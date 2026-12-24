// What the day brings: difficulty, wind, waves and crabs on the course. No drawing: also runs in node.
(function(root) {
// error: s of timing noise of the opponents; skill: their training (0-20), null = world class
// career: what is added to the skill of the opponents in the career
// wind: m/s, lowest and highest; crabs: per 500 m in every lane
// ease: how forgiving your own timing is, as [free catch, free release, risk of getting stuck when you hang on]
const LEVELS = {
    easy: {name: 'Easy', error: [0.085, 0.11], skill: 7, career: -2, wind: [0.5, 2], crabs: 1, ease: [1.8, 1.5, 0.5]},
    normal: {name: 'Normal', error: [0.055, 0.09], skill: null, career: 0, wind: [1, 4], crabs: 1, ease: [1, 1, 1]},
    hard: {name: 'Hard', error: [0.03, 0.055], skill: null, career: 3, wind: [2, 5.5], crabs: 2, ease: [1, 1, 1]},
    extreme: {name: 'Extreme', error: [0.008, 0.025], skill: null, career: 7, wind: [3, 7], crabs: 3, ease: [0.8, 0.85, 1.4]}
};

// your own numbers at this difficulty
function ease(params, level) {
    const [a, b, c] = LEVELS[level].ease;
    return {...params, CATCH_FREE: params.CATCH_FREE * a, RELEASE_FREE: params.RELEASE_FREE * b, CRAB_RISK: params.CRAB_RISK * c};
}

const LANES = 6, GUST = 26;      // m, half the distance between two gusts

class Conditions {
    constructor(level, random = Math.random) {
        const [low, high] = LEVELS[level].wind;
        this.speed = low + (high - low) * random();
        // The Bosbaan runs from west to east and the wind is mostly south-west: from behind, from the near bank.
        // 0 = straight from behind, 180 = straight against, 90 = from the near bank, -90 = from the far bank
        const from = random() < 0.55 ? 45 + (random() - 0.5) * 50 : (random() - 0.5) * 360;
        this.x = this.speed * Math.cos(from * Math.PI / 180);     // where it blows to: along the course
        this.y = -this.speed * Math.sin(from * Math.PI / 180);    // and across, positive = towards the near bank
        this.chop = Math.min(1, this.speed / 7);                  // 0-1, how high the waves are
        this.phase = random() * 7;
    }
    // 0-1: gusts are patches that travel over the water with the wind
    gust(x, time) {
        const k = Math.sin((x - this.x * time) / GUST + this.phase) * Math.sin((x - this.x * time) / (GUST * 2.7) + this.phase * 2);
        return Math.max(0, k);
    }
    // the trees keep the wind off the lanes beside the bank it comes from
    shelter(lane) {
        const away = this.y < 0 ? LANES - 1 - lane : lane;
        return 1 - 0.2 * Math.min(1, Math.abs(this.y) / 2) * Math.max(0, 1 - away / 3);
    }
    // m/s against you; negative is a tailwind
    head(lane, x, time) { return -this.x * this.shelter(lane) * (0.8 + 0.7 * this.gust(x, time)); }
}

// where the crabs are in one lane: {x, side}; never in the first 90 m or right before the finish
function crabs(level, distance, random = Math.random) {
    const n = Math.max(1, Math.round(LEVELS[level].crabs * distance / 500)), from = 90, room = (distance - 30 - from) / n;
    return Array.from({length: n}, (_, i) => ({x: from + room * (i + 0.15 + 0.7 * random()), side: random() < 0.5 ? -1 : 1}));
}

const api = {LEVELS, Conditions, crabs, ease};
if (typeof module !== 'undefined') module.exports = api; else root.Course = api;
})(typeof window === 'undefined' ? globalThis : window);
