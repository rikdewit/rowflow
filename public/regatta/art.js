// Everything drawn as SVG for the shed: people, the boat on its trestles, the shed itself.
(function() {
const INK = '#12303a';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
const line = (pts, color, w, more = '') => `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join()).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const rect = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const dot = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;

// ---- a person from the front, head at (150, 100) ----
function person(l) {
    const dark = shade(l.skin, 0.84), hair = l.hair, suit = shade(l.suit, 0.8);
    const back = {long: path('M96 96Q92 30 150 32Q208 30 204 96L212 190Q190 204 178 180L122 180Q110 204 88 190Z', shade(hair, 0.8)),
        bun: dot(150, 34, 25, shade(hair, 0.85)), curls: [[100, 92], [98, 66], [202, 92], [204, 66]].map(p => dot(...p, 20, shade(hair, 0.85))).join('')}[l.style] || '';
    const top = {short: path('M99 98Q92 42 150 42Q208 42 201 98Q196 74 176 70Q140 80 116 72Q103 80 99 98Z', hair),
        long: path('M97 112Q90 38 150 38Q210 38 203 112Q198 76 160 62Q120 74 97 112Z', hair),
        bun: path('M99 96Q96 44 150 44Q204 44 201 96Q184 64 150 64Q116 64 99 96Z', hair),
        curls: [[108, 66], [126, 50], [150, 44], [174, 50], [192, 66], [138, 64], [164, 64]].map(p => dot(...p, 18, hair)).join(''),
        cap: path('M98 84Q98 40 150 40Q202 40 202 84Z', l.trim) + path('M94 82Q150 66 206 82Q206 94 196 92Q150 80 104 92Q94 94 94 82Z', shade(l.trim, 0.82)), bald: ''}[l.style];
    const limb = (pts, w) => line(pts, l.skin, w);
    return `<g>${back}
        ${limb([[126, 400], [122, 480], [122, 560]], 34)}${limb([[174, 400], [178, 480], [178, 560]], 34)}
        ${path('M102 552h36v26H92q0-20 10-26ZM162 552h36q10 6 10 26h-46Z', '#fff')}
        ${limb([[92, 206], [74, 290], [84, 366]], 27)}${limb([[208, 206], [232, 276], [240, 330]], 27)}
        ${path('M132 130h36v44q-18 16-36 0Z', dark)}
        ${path('M80 200Q92 176 128 172Q150 190 172 172Q208 176 220 200L204 270L200 340L198 452H160L150 384L140 452H102L100 340L96 270Z', l.skin)}
        ${path('M110 178Q112 226 150 230Q188 226 190 178L206 196L204 270L200 340L198 456H158L150 388L142 456H102L100 340L96 270L94 196Z', l.suit)}
        ${path('M176 224L206 196L204 270L200 340L198 456H176Z', suit)}
        ${path('M95 238L204 262L203 292L97 268Z', l.trim)}
        ${path('M102 440h40l1 16h-41ZM158 440h40v16h-40Z', l.trim)}
        <ellipse cx="150" cy="102" rx="50" ry="56" fill="${l.skin}"/>${path('M168 50Q204 66 199 110Q194 150 156 158Q182 130 180 100Q180 70 168 50Z', dark, 'opacity=".55"')}
        ${dot(99, 106, 9, l.skin)}${dot(201, 106, 9, dark)}
        ${dot(131, 102, 5.5, INK)}${dot(169, 102, 5.5, INK)}
        ${line([[122, 88], [138, 86]], shade(hair, 0.8), 5)}${line([[162, 86], [178, 88]], shade(hair, 0.8), 5)}
        ${line([[150, 106], [146, 119], [153, 120]], dark, 4)}
        <path d="M132 132Q150 146 168 132" fill="none" stroke="${shade(l.skin, 0.5)}" stroke-width="5" stroke-linecap="round"/>${top}</g>`;
}
const standing = l => `<svg viewBox="20 0 290 600" role="img" aria-label="Your rower">
    <ellipse cx="160" cy="580" rx="110" ry="14" fill="#00000030"/>
    ${line([[252, 575], [252, 90]], '#d9a15c', 9)}${path('M238 8h32q10 0 10 10l-6 90q-14 16-28 0l-14-90q0-10 6-10Z', l.blade, `stroke="${shade(l.blade, 0.75)}" stroke-width="3"`)}
    ${person(l)}${dot(248, 330, 17, l.skin)}</svg>`;
const bust = l => `<svg viewBox="50 0 200 230" aria-hidden="true">${person(l)}</svg>`;

// ---- a person from the side, facing left, for the erg, the gym and the run ----
function joint(a, b, l1, l2, side) {
    const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1, d = Math.min(far, l1 + l2 - 0.5);
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    return [a[0] + dx / far * along - dy / far * h * side, a[1] + dy / far * along + dx / far * h * side];
}
function side(l, j) {
    const arm = (hand, c) => line([j.shoulder, joint(j.shoulder, hand, 50, 48, j.elbow || -1), hand], c, 17);
    const leg = (foot, c, s) => { const k = joint(j.hip, foot, 74, 74, j.knee || 1);
        return line([j.hip, k, foot], c, 21) + line([j.hip, [j.hip[0] + (k[0] - j.hip[0]) * 0.7, j.hip[1] + (k[1] - j.hip[1]) * 0.7]], s, 24) + line([foot, [foot[0] - 14, foot[1] + 5]], '#fff', 13); };
    const far = shade(l.skin, 0.8), h = [j.shoulder[0] + Math.sin(j.lean) * 34 - 4, j.shoulder[1] - Math.cos(j.lean) * 14 - 28];
    const cover = l.style === 'cap' ? l.trim : l.hair;
    return (j.foot2 ? leg(j.foot2, far, shade(l.suit, 0.75)) : '') + (j.hand2 ? arm(j.hand2, far) : '')
        + (l.style === 'long' ? line([[h[0] + 14, h[1] - 4], [h[0] + 26, h[1] + 34]], l.hair, 22) : '') + (l.style === 'bun' ? dot(h[0] + 22, h[1] - 18, 12, l.hair) : '')
        + leg(j.foot, l.skin, l.suit) + line([[j.shoulder[0], j.shoulder[1]], [h[0], h[1] + 10]], far, 18)
        + line([j.hip, j.shoulder], l.suit, 40) + line([[j.hip[0], j.hip[1] - 22], [j.shoulder[0], j.shoulder[1]]], l.trim, 9)
        + dot(...h, 24, l.skin) + (l.style === 'bald' ? '' : path(`M${h[0] - 19} ${h[1] - 14}A24 24 0 1 1 ${h[0] + 14} ${h[1] + 19}Q${h[0] + 15} ${h[1] - 13} ${h[0] - 19} ${h[1] - 14}Z`, cover, l.style === 'curls' ? `stroke="${cover}" stroke-width="9" stroke-linejoin="round"` : ''))
        + (l.style === 'cap' ? line([[h[0] - 16, h[1] - 13], [h[0] - 36, h[1] - 10]], shade(cover, 0.8), 7) : '')
        + dot(h[0] - 13, h[1] - 1, 3, INK) + arm(j.hand, l.skin);
}

// ---- the boat from above, bow to the right, centre at (500, 150) ----
const BEAM = {wide: 46, round: 36, narrow: 26};
function bladeShape(kind) {
    return {spoon: 'M0-7Q50-15 96-10Q112 0 96 10Q50 15 0 7Z', macon: 'M0-6Q50-24 88-18Q102 0 88 18Q50 24 0 6Z', cleaver: 'M0-7L22-14H92Q98-14 98-8V32Q98 38 92 38H34Q16 34 0 7Z'}[kind];
}
function oar(l, kind, x, y, angle, gear) {
    const shaft = kind === 'cleaver' ? '#2b3338' : '#d9a15c';
    return `<g transform="translate(${x} ${y}) rotate(${angle})">${line([[-70, 0], [250, 0]], shaft, 8)}${line([[-92, 0], [-62, 0]], '#e2412f', 11)}
        ${rect({light: -12, middle: -4, heavy: 4}[gear || 'middle'], -9, 14, 18, INK, 'rx="3"')}
        <g transform="translate(248 0)">${path(bladeShape(kind), l.blade, `stroke="${shade(l.blade, 0.72)}" stroke-width="3"`)}</g></g>`;
}
// without: parts still missing, for the repair
function boat(l, set, without = []) {
    const w = BEAM[set.hull], c = l.boat, has = k => !without.includes(k);
    const hull = `M30 150Q250 ${150 - w * 1.25} 500 ${150 - w}Q750 ${150 - w * 1.25} 975 150Q750 ${150 + w * 1.25} 500 ${150 + w}Q250 ${150 + w * 1.25} 30 150Z`;
    const skin = {cedar: [-0.6, -0.2, 0.2, 0.6].map(f => `<path d="M60 150Q250 ${150 + w * 1.25 * f} 500 ${150 + w * f}Q750 ${150 + w * 1.25 * f} 950 150" fill="none" stroke="${shade(c, 0.72)}" stroke-width="2.5"/>`).join(''),
        glass: `<path d="M90 ${149 - w * 0.15}Q300 ${150 - w * 0.8} 500 ${150 - w * 0.62}Q700 ${150 - w * 0.8} 910 ${149 - w * 0.15}" fill="none" stroke="#ffffffa0" stroke-width="6" stroke-linecap="round"/>`,
        carbon: path('M30 150Q190 ' + (150 - w * 0.9) + ' 330 ' + (150 - w * 1.09) + 'V' + (150 + w * 1.09) + 'Q190 ' + (150 + w * 0.9) + ' 30 150Z', 'url(#weave)') + path('M975 150Q830 ' + (150 - w * 0.95) + ' 670 ' + (150 - w * 1.09) + 'V' + (150 + w * 1.09) + 'Q830 ' + (150 + w * 0.95) + ' 975 150Z', 'url(#weave)')}[set.material];
    const rig = s => line([[440, 150 + s * w * 0.8], [505, 150 + s * 96], [560, 150 + s * w * 0.8]], '#c4ced2', 8) + dot(505, 150 + s * 96, 8, '#e2412f');
    return `<defs><pattern id="weave" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#2b3338"/><path d="M0 0h6v6H0ZM6 6h6v6H6Z" fill="#434e54"/></pattern></defs>
        ${path(hull, '#00000030', 'transform="translate(6 16)"')}${path(hull, c, `stroke="${shade(c, 0.68)}" stroke-width="5"`)}${skin}
        ${path(`M345 150Q350 ${150 - w * 0.72} 390 ${150 - w * 0.72}H610Q650 ${150 - w * 0.72} 655 150Q650 ${150 + w * 0.72} 610 ${150 + w * 0.72}H390Q350 ${150 + w * 0.72} 345 150Z`, INK)}
        ${line([[400, 150 - w * 0.34], [600, 150 - w * 0.34]], '#8fa3ab', 4)}${line([[400, 150 + w * 0.34], [600, 150 + w * 0.34]], '#8fa3ab', 4)}
        ${rect(376, 150 - w * 0.5, 16, w, '#e2412f', 'rx="4"')}
        ${has('seat') ? rect(500, 150 - w * 0.52, 44, w * 1.04, '#e6d3a3', 'rx="10"') : ''}
        ${dot(966, 150, 8, '#fff')}
        ${has('rigger') ? rig(-1) + rig(1) : ''}
        ${has('oars') ? oar(l, set.oars, 505, 54, 188, set.gearing) + oar(l, set.oars, 505, 246, 172, set.gearing).replace('<g transform="translate(248 0)">', '<g transform="translate(248 0) scale(1 -1)">') : ''}`;
}
const boatSvg = (l, set) => `<svg viewBox="0 -35 1000 370" role="img" aria-label="Your boat">${boat(l, set)}</svg>`;

// small pictures on the shelf
function partIcon(slot, part, l) {
    if (slot === 'oars') return `<svg viewBox="-60 -34 190 78" aria-hidden="true">${line([[-56, 0], [4, 0]], part === 'cleaver' ? '#2b3338' : '#d9a15c', 9)}${path(bladeShape(part), l.blade, `stroke="${shade(l.blade, 0.72)}" stroke-width="3"`)}</svg>`;
    const set = {hull: slot === 'hull' ? part : 'round', material: slot === 'material' ? part : 'glass', oars: 'spoon'};
    if (slot === 'hull') {   // the hull seen from the front says more than from above
        const w = BEAM[part] * 1.35, d = {wide: 34, round: 42, narrow: 50}[part];
        return `<svg viewBox="0 0 190 78" aria-hidden="true">${path(`M${95 - w} 12Q${95 - w} ${12 + d * 1.3} 95 ${14 + d * 1.15}Q${95 + w} ${12 + d * 1.3} ${95 + w} 12Z`, l.boat, `stroke="${shade(l.boat, 0.68)}" stroke-width="5"`)}${line([[4, 44], [186, 44]], '#1f7f95', 4, 'stroke-dasharray="10 9"')}</svg>`;
    }
    const fill = {cedar: '#b9783f', glass: '#e8eef0', carbon: 'url(#weave2)'}[part];
    return `<svg viewBox="0 0 190 78" aria-hidden="true"><defs><pattern id="weave2" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#2b3338"/><path d="M0 0h6v6H0ZM6 6h6v6H6Z" fill="#58656c"/></pattern></defs>
        ${path('M16 20L150 8L176 52L40 70Z', fill, `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`)}${part === 'cedar' ? [0, 1, 2].map(i => line([[24 + i * 7, 33 + i * 12], [155 + i * 7, 20 + i * 12]], '#80562f', 3)).join('') : part === 'glass' ? line([[40, 32], [120, 24]], '#fff', 9) : ''}</svg>`;
}

// ---- the shed: every group with data-do is a place you can go ----
function shed(g, cover) {
    const l = g.look, label = (x, y, t) => `<text x="${x}" y="${y}" class="tag">${t}</text>`;
    const spot = (what, name, x, y, art, hit) => `<g data-do="${what}" class="spot"><title>${name}</title>${rect(...hit, 'transparent')}${art}${label(x, y, name)}</g>`;
    const planks = Array.from({length: 51}, (_, i) => rect((i - 17) * 72, 0, 70, 400, i % 3 ? '#a86f43' : '#a0683e')).join('');
    const canal = `${rect(470, 60, 250, 150, '#bfe6ea')}${path('M470 150Q540 118 600 138T720 128V170H470Z', '#7fae4f')}${rect(470, 162, 250, 48, '#1f7f95')}${line([[490, 180], [540, 180]], '#5fb4c2', 4)}${line([[620, 194], [690, 194]], '#5fb4c2', 4)}
        ${path('M560 176h96l-10 8h-76Z', '#fff')}${dot(606, 156, 7, '#8a5a3c')}${line([[606, 164], [606, 175]], '#1f4a86', 10)}${line([[580, 184], [606, 171], [634, 186]], INK, 2.5)}
        <rect x="470" y="60" width="250" height="150" fill="none" stroke="#5f3d22" stroke-width="13"/>${line([[595, 60], [595, 210]], '#5f3d22', 8)}`;
    const erg = `<g transform="translate(20 0)">${line([[60, 440], [285, 430]], '#8fa3ab', 11)}${line([[90, 440], [78, 470]], INK, 9)}${line([[270, 432], [280, 470]], INK, 9)}${dot(70, 402, 44, INK)}${dot(70, 402, 34, '#d5dde0')}${dot(70, 402, 9, '#e2412f')}${line([[96, 372], [122, 330]], INK, 8)}${rect(104, 304, 44, 30, INK, 'rx="4"')}${rect(110, 309, 32, 20, '#8fdcec')}${rect(196, 412, 46, 13, '#ffd21f', 'rx="6"')}${line([[108, 394], [160, 390]], '#ffd21f', 8)}</g>`;
    const weights = `${rect(985, 372, 180, 10, INK)}${rect(985, 440, 180, 10, INK)}${rect(985, 362, 9, 112, INK)}${rect(1156, 362, 9, 112, INK)}${[[1008, 20], [1060, 26], [1118, 32]].map(([x, r], i) => dot(x, 372 - r * 0.62, r * 0.62, ['#e2412f', '#2b5fa8', '#ffd21f'][i])).join('')}${line([[1000, 424], [1150, 424]], '#8fa3ab', 7)}${dot(1012, 424, 17, '#e2412f')}${dot(1138, 424, 17, '#e2412f')}`;
    const wim = `${rect(152, 70, 108, 84, '#5f3d22')}${rect(161, 79, 90, 66, '#e6d3a3')}${line([[170, 128], [244, 128]], '#8a7a58', 5)}${dot(205, 104, 7, '#8a7a58')}${line([[205, 112], [205, 124]], '#8a7a58', 11)}`;
    const book = `${wim}${rect(158, 176, 94, 9, '#5f3d22')}<g transform="rotate(-6 205 160)">${rect(176, 160, 56, 16, '#e2412f', 'rx="2"')}${rect(180, 164, 52, 9, '#fff')}</g>`;
    const mirror = `${rect(330, 62, 88, 128, '#ffd21f', 'rx="44"')}${rect(339, 71, 70, 110, '#d9f1f3', 'rx="35"')}<svg x="342" y="86" width="64" height="86" viewBox="62 0 176 236">${person(l)}</svg>`;
    const poster = `<g transform="rotate(2 830 120)">${rect(775, 56, 112, 142, '#fff')}${rect(775, 56, 112, 34, '#e2412f')}${rect(785, 152, 92, 30, '#1f7f95')}${path('M792 158h78l-9 8h-60Z', '#ffd21f')}${line([[790, 106], [872, 106]], INK, 6)}${line([[790, 122], [850, 122]], INK, 6)}${dot(831, 60, 5, INK)}</g>`;
    const board = `${rect(940, 62, 118, 98, '#d9a15c')}${rect(950, 74, 42, 34, '#fff')}${rect(1002, 80, 44, 28, '#fff36b')}${rect(966, 118, 48, 30, '#fff')}${dot(971, 76, 4, '#e2412f')}${dot(1024, 82, 4, '#2b5fa8')}`;
    const bed = `${line([[1088, 60], [1088, 150]], '#5f3d22', 9)}${line([[1186, 60], [1186, 150]], '#5f3d22', 9)}${path('M1088 138Q1137 232 1186 138Q1137 190 1088 138Z', '#2fa36b')}${path('M1096 146Q1112 172 1136 172L1132 156Q1112 156 1096 146Z', '#fff')}`;
    const skiff = `<ellipse cx="640" cy="478" rx="330" ry="15" fill="#00000030"/>${line([[455, 400], [430, 478]], '#5f3d22', 13)}${line([[455, 400], [480, 478]], '#5f3d22', 13)}${line([[825, 400], [800, 478]], '#5f3d22', 13)}${line([[825, 400], [850, 478]], '#5f3d22', 13)}<svg x="320" y="245" width="640" height="190" viewBox="0 0 1000 300" overflow="visible">${boat(l, g.boat)}</svg>`;
    return `<svg viewBox="0 0 1200 560" ${cover ? 'preserveAspectRatio="xMidYMid slice"' : 'overflow="visible"'} class="scene" role="group" aria-label="Your shed"><defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></linearGradient></defs>
        ${rect(-1200, -600, 3600, 1100, '#a86f43')}${planks}${rect(-1200, -600, 3600, 626, '#5f3d22')}${rect(-1200, 400, 3600, 900, '#80562f')}${[430, 468, 514].map(y => rect(-1200, y, 3600, 3, '#6b4626')).join('')}
        ${path('M476 210H714L900 560H330Z', 'url(#sun)', 'pointer-events="none"')}${spot('cardio', 'Run', 595, 238, canal, [460, 30, 270, 215])}
        ${spot('book', 'Wim’s notebook', 205, 214, book, [130, 60, 150, 160])}${spot('look', 'Mirror', 374, 216, mirror, [322, 55, 104, 168])}
        ${spot('race', 'Next race', 831, 226, poster, [765, 45, 135, 188])}${spot('job', 'Jobs', 999, 186, board, [935, 55, 128, 138])}${spot('rest', 'Rest', 1137, 214, bed, [1078, 55, 118, 165])}
        ${spot('erg', 'Erg', 180, 506, erg, [40, 290, 285, 222])}${spot('gym', 'Weights', 1075, 506, weights, [975, 320, 200, 192])}${spot('boat', 'Your boat', 640, 512, skiff, [330, 262, 620, 256])}</svg>`;
}

window.Art = {INK, esc, shade, line, rect, dot, path, person, standing, bust, side, boat, boatSvg, partIcon, shed, oar};
})();
