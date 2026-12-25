// What you and your boat look like: the choices of the main menu. Only looks, it never makes anybody faster.
// A look is kept and sent as a short code, one character for each choice.
// New answers go at the end of a row and new questions at the end of the list, or old codes change; what an old code lacks is the first answer.
{
const CHOICES = {
    skin: ['Skin', ['#f3c7a2', '#f6d3b5', '#d9a077', '#c98a5e', '#8a5a3c', '#6e4530']],
    style: ['Hair', ['short', 'long', 'bun', 'curls', 'cap', 'bald']],
    hair: ['Hair colour', ['#5a3a22', '#1b1512', '#a8622c', '#e8c66a', '#c9522c', '#b9c0c4']],
    suit: ['Suit', ['#12303a', '#2b5fa8', '#e2412f', '#1f7049', '#7a3f8c', '#e8eef0', '#e58aa6']],
    trim: ['Stripe and cap', ['#ffd21f', '#ffffff', '#e2412f', '#8fdcec', '#f08a3c', '#2fa36b']],
    boat: ['Colour', ['#ffd21f', '#e2412f', '#ffffff', '#2fa36b', '#2b5fa8', '#f08a3c', '#8f63c9', '#8fdcec', '#e58aa6', '#12303a', '#b9783f']],
    material: ['Made of', ['glass', 'cedar', 'carbon']],
    blade: ['Blades', ['#ffd21f', '#ffffff', '#e2412f', '#2b5fa8', '#2fa36b', '#f08a3c', '#12303a']],
    oars: ['Blade shape', ['cleaver', 'macon', 'spoon']],
    eyes: ['Eyes', ['dots', 'round', 'almond', 'sleepy', 'big']],
    eye: ['Eye colour', ['#12303a', '#6b4226', '#3b7dc4', '#3f8f5a', '#8a949a', '#b9822b']],
    lashes: ['Lashes', ['none', 'short', 'long']],
    brows: ['Eyebrows', ['normal', 'thin', 'thick', 'sharp', 'arched']],
    nose: ['Nose', ['small', 'button', 'wide', 'long', 'hooked']],
    mouth: ['Mouth', ['smile', 'grin', 'straight', 'full', 'smirk']],
    ears: ['Ears', ['normal', 'small', 'big', 'pointy']],
    chin: ['Chin', ['round', 'pointed', 'square', 'long']],
    beard: ['Beard', ['none', 'stubble', 'moustache', 'goatee', 'full']],
    extra: ['Extras', ['none', 'freckles', 'glasses', 'sunglasses', 'earrings']],
    build: ['Build', ['average', 'slim', 'sturdy', 'big']],
    muscles: ['Biceps', ['normal', 'thin', 'strong', 'huge']]
};
const NAMES = {glass: 'Plastic', cedar: 'Wood', carbon: 'Carbon', cleaver: 'Hatchet', macon: 'Tulip', spoon: 'Slim',
    '#1b1512': 'black', '#5a3a22': 'brown', '#a8622c': 'chestnut', '#e8c66a': 'blond', '#c9522c': 'red', '#b9c0c4': 'grey', '#12303a': 'dark blue', '#2b5fa8': 'blue', '#e2412f': 'red', '#1f7049': 'dark green',
    '#7a3f8c': 'purple', '#8f63c9': 'purple', '#e8eef0': 'light grey', '#ffd21f': 'yellow', '#ffffff': 'white', '#8fdcec': 'light blue', '#f08a3c': 'orange', '#2fa36b': 'green', '#b9783f': 'wood', '#e58aa6': 'pink', '#6b4226': 'brown', '#3b7dc4': 'blue', '#3f8f5a': 'green', '#8a949a': 'grey', '#b9822b': 'amber'};
const TABS = {face: ['skin', 'style', 'hair', 'eyes', 'eye', 'lashes', 'brows', 'nose', 'mouth', 'ears', 'chin', 'beard', 'extra'], body: ['build', 'muscles', 'suit', 'trim'], boat: ['boat', 'material', 'blade', 'oars']};
const OLD = 9, keys = Object.keys(CHOICES), $ = id => document.getElementById(id);

// code -> the colours of a boat in the race, or null when it isn't a look
function read(code) {
    if (typeof code !== 'string' || code.length < OLD || code.length > keys.length) return null;
    code = code.padEnd(keys.length, '0');
    const l = {};
    for (let i = 0; i < keys.length; i++) {
        const v = CHOICES[keys[i]][1][parseInt(code[i], 36)];
        if (!v) return null;
        l[keys[i]] = v;
    }
    return {...l, color: l.boat, shade: Art.shade(l.boat, 0.72)};
}
const FIRST = '0'.repeat(keys.length);
let mine = null, tab = 'face', changed = () => {};       // null: never chosen, then friends races give you a colour of your own
try { const old = localStorage.getItem('rowflow-look'); if (read(old)) mine = old; } catch (e) { /* no storage */ }

function pick(key, i) {
    const code = [...(mine || FIRST).padEnd(keys.length, '0')];
    code[keys.indexOf(key)] = i.toString(36); mine = code.join('');
    try { localStorage.setItem('rowflow-look', mine); } catch (e) { /* only for this visit */ }
    draw(); changed();
}
function draw() {
    const l = read(mine || FIRST);
    $('to-look').innerHTML = `<svg viewBox="68 14 164 164" aria-hidden="true">${Art.person(l)}<path d="M60 150Q150 138 240 150Q150 206 60 150Z" fill="${l.boat}" stroke="${Art.INK}" stroke-width="5"/></svg>`;
    // the whole boat is long and thin: the rower's place and the blades say the most
    $('look-picture').innerHTML = tab === 'face' ? Art.portrait(l) : tab === 'body' ? Art.standing(l) : Art.boatSvg(l, {hull: 'round', material: l.material, oars: l.oars});
    $('look-picture').dataset.shows = tab;
    for (const b of document.querySelectorAll('[data-look-tab]')) b.setAttribute('aria-pressed', b.dataset.lookTab === tab);
    for (const key of keys) {
        $('look-' + key).hidden = !TABS[tab].includes(key);
        CHOICES[key][1].forEach((o, i) => $('look-' + key).children[i + 1].setAttribute('aria-pressed', l[key] === o));
    }
}
for (const key of Object.values(TABS).flat()) {
    const [title, options] = CHOICES[key], box = document.createElement('fieldset'), legend = document.createElement('legend');
    box.id = 'look-' + key; legend.textContent = title; box.append(legend);
    options.forEach((o, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        if (o[0] === '#') { b.className = 'swatch'; b.style.background = o; b.setAttribute('aria-label', key === 'skin' ? 'skin tone ' + (i + 1) : NAMES[o]); }
        else b.textContent = NAMES[o] || o[0].toUpperCase() + o.slice(1);
        b.addEventListener('click', () => pick(key, i));
        box.append(b);
    });
    $('look-choices').append(box);
}
for (const b of document.querySelectorAll('[data-look-tab]')) b.addEventListener('click', () => { tab = b.dataset.lookTab; draw(); document.querySelector('.card.look').scrollTop = 0; });
draw();
// somebody else: any face, build and boat
const any = () => read(keys.map(k => Math.floor(Math.random() * CHOICES[k][1].length).toString(36)).join(''));
window.Look = {read, any, get code() { return mine; }, get mine() { return read(mine || FIRST); }, onChange(f) { changed = f; }};
}
