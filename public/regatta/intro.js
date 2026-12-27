// Before the start, as on television: the whole field, and then every rower with a name and a lane. Seen through the camera of the slow motion.
(function() {
const {smooth, clamp} = Rowing, {Cinema} = Replay, {LANE, BOAT} = RegattaView;
const OPEN = 2, EACH = 2.1, WIPE = 0.18;         // s
const DAY = {sky: ['#7fc4e8', '#b9e0ee', '#e6f4f2'], trees: ['#3f7a43', '#4d8a4b'], bank: '#7fae4f', water: ['#6fb3bf', '#2b8ba0', '#0f5a70'], glint: '#d8f3f4', people: 0};
const mix = (a, b, k) => a + (b - a) * k;
const long = boats => OPEN + EACH * boats;

class Parade extends Cinema {
    show(boats, t, still) {
        const {w, h} = this, tall = h > w, i = t < OPEN ? -1 : Math.min(boats.length - 1, Math.floor((t - OPEN) / EACH)), k = clamp(i < 0 ? t / OPEN : (t - OPEN) / EACH - i, 0, 1), go = still ? 0.5 : k;
        const lanes = Math.max(...boats.map(b => b.lane)) + 1, stern = -8.2 * BOAT / 2;
        let cam, focus, look, at = 0.5;
        if (i < 0) {                       // everybody on the line, the camera glides along
            focus = lanes * LANE / 2; look = 0.6; at = 0.55;
            cam = {x: stern + mix(2.5, 0, smooth(go)), z: tall ? 19 : 12, away: 42, wide: mix(tall ? 19 : 34, tall ? 17 : 30, go)};
        } else {                           // from the boat to the face
            focus = (boats[i].lane + 0.5) * LANE; look = mix(1.1, 1.5, smooth(go * 1.6)); at = tall ? 0.45 : 0.44;
            cam = {x: stern - 0.55 + mix(0.9, 0, smooth(go * 1.6)), z: 3.4, away: 22, wide: mix(tall ? 8 : 13, tall ? 3.9 : 7, smooth(go * 1.6)) - 0.25 * go};
        }
        cam.sx = 0.5; cam.y = focus + cam.away; cam.f = w / cam.wide * cam.away; cam.tilt = clamp(cam.z / cam.away, 0.12, 0.6);
        if (i < 0) {                       // all lanes fit between the title and the bottom
            const low = l => (cam.z - look) * cam.f / (cam.y - (l + 0.5) * LANE), room = h * 0.42, spread = low(lanes - 1) - low(0);
            if (spread > room) cam.z = look + (cam.z - look) * room / spread;
            cam.sy = at - (low(lanes - 1) + low(0)) / 2 / h;
        } else cam.sy = at - (cam.z - look) * cam.f / cam.away / h;
        this.cam = cam; this.from = cam.x - cam.wide * 1.4 - 9; this.to = cam.x + cam.wide * 1.4 + 9; this.close = i >= 0;
        this.world(1e5, t, lanes);
        for (let l = 0; l < lanes; l++) {
            if (i < 0 || l === boats[i].lane) { this.depth(l * LANE); this.buoyLine(l, 1e5); }
            const b = boats.find(x => x.lane === l);
            if (!b || (i >= 0 && b !== boats[i])) continue;
            const y = (l + 0.5) * LANE; this.depth(y);
            this.poly([[-24, y - 0.9], [-14.2, y - 0.9], [-14.2, y + 0.9], [-24, y + 0.9]], '#80562f');
            // a stand-in, so that nothing of this stays on the boat of the race
            this.boat(Object.assign(Object.create(b), {glow: null, lastPhase: b.s.phase, surfs: 0, skim: null, nextSkim: null}), t, 0, still);
        }
        if (i < 0) { this.depth(lanes * LANE); this.buoyLine(lanes, 1e5); }
        this.particles = []; this.puddles = [];
        this.g.globalAlpha = 1;
        // a short dip to white between the shots
        const cut = i < 0 ? 1 : k * EACH / WIPE;
        if (cut < 1 && !still) { this.g.fillStyle = `rgba(255,255,255,${0.85 * (1 - cut)})`; this.g.fillRect(0, 0, w, h); }
        return i;
    }
}

const $ = id => document.getElementById(id);
let screen = null, now = null, shown = null;
// info: {title, words, lane(b), name(b), about(b), still}
function start(boats, info) {
    if (!screen) { screen = new Parade($('intro-film')); screen.light = DAY; screen.relaxed = true; new ResizeObserver(() => { if (now) screen.resize(); }).observe($('intro-film')); }
    now = {boats, info}; shown = null; screen.resize();
}
// t: s since it began. True when it's over
function frame(t) {
    if (!now) return true;
    const {boats, info} = now;
    if (screen.w) {
        const i = screen.show(boats, clamp(t, 0, long(boats.length) - 0.001), info.still);
        if (i !== shown) {
            shown = i;
            const b = boats[i], card = $('intro-card');
            $('intro-title').hidden = i >= 0; card.hidden = i < 0;
            if (b) {
                $('intro-lane').textContent = info.lane(b); $('intro-name').textContent = info.name(b); $('intro-about').textContent = info.about(b);
                card.style.setProperty('--boat', b.color); card.classList.toggle('you', !!b.prompt);
                card.style.animation = 'none'; card.offsetWidth; card.style.animation = '';       // comes in again
            } else { $('intro-where').textContent = info.title; $('intro-words').textContent = info.words; }
        }
    }
    return t >= long(boats.length);
}
window.Intro = {long, start, frame, stop() { now = null; }};
})();
