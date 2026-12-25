// Tips for new rowers, on the water: one at a time, until you have done it. After that they don't come back, unless you ask for them under How to row.
(function() {
const KEY = 'rowflow-tips', $ = id => document.getElementById(id);
const CATCH = '<kbd class="mouse">Space</kbd><kbd class="touch"><i data-thumb="catch">Right</i> thumb</kbd>', PUSH = '<kbd class="mouse">Any letter</kbd><kbd class="touch"><i data-thumb="push">Left</i> thumb</kbd>';
const early = x => x < 0 ? 'A bit later' : 'A bit sooner';
// use: which thumb. need: how many good strokes. good: did this stroke do it. hint: what to change when it didn't
const STEPS = [
    {name: 'go', use: 'catch', words: `Wait for green. Then press and hold ${CATCH}`},
    {name: 'release', use: 'catch', need: 2, words: `Let go of ${CATCH} when the hands reach the body`, good: x => x.releaseScore > 0.6, hint: x => early(x.releaseError)},
    {name: 'catch', use: 'catch', need: 2, words: `Hold ${CATCH} again when the rower is fully forward`, good: x => !x.first && x.catchScore > 0.6, hint: x => x.first ? '' : early(x.catchError)},
    {name: 'push', use: 'push', need: 3, words: `For more power, also hold ${PUSH} once the blades are in`,
        good: x => Object.keys(x.pressed).length > 0 && x.lost < 0.12, hint: x => Object.keys(x.pressed).length ? 'Push a moment later, when the blades are in' : ''}
];
// these wait for their moment
const LATER = [
    {name: 'tired', use: 'push', need: 4, words: 'Your rower gets tired: see the bars. Skip a few pushes to recover', when: s => ['legs', 'back', 'arms'].some(p => s.fresh(p) < 0.4), good: () => true},
    {name: 'ten', use: '', need: 99, words: 'You earned a power ten! Start it with <kbd class="mouse">Enter</kbd><span class="touch">the yellow button</span> and push hard', when: s => s.tenReady, over: s => !s.tenReady}
];
const MOST = 9;              // strokes for one tip: then the next one, or it gets in the way
let known = new Set(), sculler = null, tip = null, count = 0, tries = 0, strokes = 0, praise = 0, shown = '';
try { known = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { /* new */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify([...known])); } catch (e) { /* only for this visit */ } buttons(); }
const off = () => [...STEPS, ...LATER].every(t => known.has(t.name));
function buttons() { const b = $('tips-again'); b.setAttribute('aria-pressed', !off()); b.textContent = off() ? 'Show tips while rowing' : 'Tips while rowing: on'; }

function show(t, hint = '', done = false) {
    const now = t ? t.name + hint + done : '';
    if (now === shown) return;
    shown = now; $('tip').hidden = !t; document.body.dataset.tip = t && !done ? t.use : '';
    if (!t) return;
    $('tip').dataset.use = t.use; $('tip').classList.toggle('done', done);
    $('tip-words').innerHTML = done ? 'Good!' : t.words; $('tip-hint').textContent = hint;
    api.changed();
}
const next = s => STEPS.find(t => !known.has(t.name)) || LATER.find(t => !known.has(t.name) && t.when(s));
function learned(s, well) {
    known.add(tip.name); save();
    if (well) { praise = 0.9; show(tip, '', true); }
    tip = null;
}
function update(state, s, dt) {
    if (s !== sculler) { sculler = s; tip = null; strokes = s.strokes.length; praise = 0; }
    if (!['start', 'race'].includes(state) || s.finishTime !== null || s.phase === 'crab') return show(null);
    if ((praise -= dt) > 0) return;
    if (!tip) {
        tip = next(s); count = tries = 0; strokes = s.strokes.length;
        if (!tip) return show(null);
        // before the start only the first one makes sense
        if (state === 'start' && tip.name !== 'go') { tip = null; return show(null); }
        show(tip);
    }
    if (tip.name === 'go') { if (state === 'race' && s.phase === 'drive') learned(s, false); return; }
    if (tip.over && tip.over(s)) return learned(s, false);
    while (tip && strokes < s.strokes.length) {
        const x = s.strokes[strokes++], ok = tip.good && tip.good(x);
        tries++; if (ok) count++;
        if (count >= tip.need) return learned(s, tip.name !== 'tired');
        if (tries >= MOST) return learned(s, false);
        if (tip.good) show(tip, ok ? '' : tip.hint ? tip.hint(x) : '');
    }
}
const all = () => { for (const t of [...STEPS, ...LATER]) known.add(t.name); save(); };
const api = window.Tips = {update, learned: all, changed: () => {}};
$('tip-close').addEventListener('click', e => { e.currentTarget.blur(); for (const t of [...STEPS, ...LATER]) known.add(t.name); tip = null; praise = 0; save(); show(null); });
$('tips-again').addEventListener('click', () => { if (off()) known.clear(); else for (const t of [...STEPS, ...LATER]) known.add(t.name); save(); });
buttons();
})();
