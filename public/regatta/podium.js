// The ceremony after a race: a stepped podium with the first three, in their own looks, with medals. Drawn as SVG with the people of art.js.
(function() {
const {INK, esc, shade, rect, dot, path, person} = Art;
const MEDAL = [['#ffc52e', '#c98a00', 'Gold'], ['#d5dee2', '#8d9ca3', 'Silver'], ['#d98d4f', '#94552a', 'Bronze']];
// place: middle of the step, its height, and the moment it is filled, in s (on the bars of the fanfare in sound.js)
const STEPS = [{x: 450, high: 215, at: 3.8, pose: 'cheer'}, {x: 190, high: 135, at: 1.9, pose: 'wave'}, {x: 710, high: 80, at: 0.15, pose: 'rest'}];
const FLOOR = 900, WIDE = 250;

function medal(i) {
    const [color, edge] = MEDAL[i];
    return `<g class="medal">${path('M116 176L146 262L158 262L128 172Z', '#e2412f')}${path('M184 176L154 262L142 262L172 172Z', '#2b5fa8')}
        ${dot(150, 278, 27, edge)}${dot(150, 278, 22, color)}<text x="150" y="289" text-anchor="middle" font-size="30" font-weight="700" fill="${edge}">${i + 1}</text></g>`;
}
function place(i, {look, name, time, you}) {
    const {x, high, at, pose} = STEPS[i], top = FLOOR - high, size = name.length > 9 ? Math.max(20, 38 * 9 / name.length) : 38;
    return `<g class="rower" style="animation-delay:${at}s"><g transform="translate(${x - 150 * 0.92} ${top - 575 * 0.92}) scale(.92)">
            <ellipse cx="150" cy="577" rx="80" ry="9" fill="#00000030"/>${person({style: 'short', ...look}, pose)}<g style="animation-delay:${at + 0.55}s" class="drop">${medal(i)}</g></g></g>
        ${rect(x - WIDE / 2, top, WIDE, high + 6, i ? '#e9eff0' : '#ffffff')}${rect(x - WIDE / 2, top, WIDE, 13, MEDAL[i][0])}
        <text x="${x}" y="${top + (high > 100 ? 58 : 47)}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${INK}">${esc(name)}</text>
        <text x="${x}" y="${top + (high > 100 ? 92 : 73)}" text-anchor="middle" font-size="${high > 100 ? 29 : 25}" font-weight="600" fill="${INK}">${esc(time)}</text>
        ${high > 180 ? `<text x="${x}" y="${top + 185}" text-anchor="middle" font-size="88" font-weight="700" fill="${MEDAL[i][1]}">1</text>` : ''}
        ${you ? `<path d="M${x - WIDE / 2 + 3} ${top + 16}h${WIDE - 6}v${high - 16}h${-(WIDE - 6)}Z" fill="none" stroke="#ffd21f" stroke-width="7"/>` : ''}`;
}
// the Bosbaan behind it: water, trees, flags and people. Wider than any screen
function behind() {
    let s = rect(-1600, -1500, 4100, 2130, '#a9dcea') + rect(-1600, 585, 4100, 120, '#1f7f95') + rect(-1600, 690, 4100, 1700, '#7fb04f') + rect(-1600, FLOOR - 4, 4100, 1500, '#e2d3a4');
    for (let i = -16; i < 27; i++) { const r = Math.abs(Math.sin(i * 7.3)); s += dot(i * 96 + r * 40, 560 - r * 25, 62 + r * 24, i % 2 ? '#3f8b45' : '#4d9c50'); }
    s += rect(-1600, 585, 4100, 9, '#5f9441');
    for (let i = -34; i < 58; i++) {
        const r = Math.abs(Math.sin(i * 12.9)) % 1, x = i * 47 + r * 14, y = 762 + (i % 2 ? 26 : 0);
        const coat = ['#e2412f', '#ffd21f', '#ffffff', '#2b5fa8', '#f08a3c', '#2fa36b'][Math.floor(r * 60) % 6], skin = ['#e8b48c', '#c98a5e', '#8a5a3c', '#d9a077'][Math.floor(r * 40) % 4];
        s += `<g class="fan" style="animation-delay:${(r * 0.7).toFixed(2)}s"><path d="M${x - 19} ${y + 95}V${y + 40}q0-20 19-20t19 20v55Z" fill="${coat}"/>${dot(x, y, 16, skin)}</g>`;
    }
    return s + rect(-1600, 846, 4100, 12, '#ffffff') + Array.from({length: 42}, (_, i) => rect(-1600 + i * 100, 846, 9, 52, '#ffffff')).join('');
}
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
function confetti() {
    if (quiet.matches) return '';
    return Array.from({length: 70}, (_, i) => `<i style="left:${(i * 37.7) % 100}%;background:${['#ffd21f', '#e2412f', '#fff', '#2b5fa8', '#2fa36b', '#f08a3c'][i % 6]};animation-delay:${(3.9 + (i * 0.61) % 4).toFixed(2)}s;animation-duration:${(3 + (i * 0.37) % 2.2).toFixed(2)}s"></i>`).join('');
}
// first: up to three of {look, name, time, you}, the winner first
function show(box, first) {
    const words = first.map((p, i) => `${MEDAL[i][2]}: ${p.name}, ${p.time}`).join('. ');
    box.innerHTML = `<svg viewBox="50 115 800 800" role="img" aria-label="${esc(words)}">${behind()}${first.map((p, i) => place(i, p)).reverse().join('')}</svg><div class="confetti" aria-hidden="true">${confetti()}</div>`;
}
window.Podium = {show, STEPS};
})();
