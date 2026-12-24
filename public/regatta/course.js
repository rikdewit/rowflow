// What you choose before a race: opponents, wind, waves and crabs. No drawing: also runs in node.
(function(root) {
// Only the opponents. Your own rowing works the same everywhere.
// error: s of timing noise; skill: their training (0-20), null = world class; career: what is added to their skill in story mode
const LEVELS = {
    easy: {name: 'Easy', error: [0.085, 0.11], skill: 7, career: -2},
    normal: {name: 'Normal', error: [0.055, 0.09], skill: null, career: 0},
    hard: {name: 'Hard', error: [0.03, 0.055], skill: null, career: 3},
    extreme: {name: 'Extreme', error: [0.008, 0.025], skill: null, career: 7}
};
// m/s, lowest and highest
const WIND = {
    calm: {name: 'Calm', speed: [0.2, 0.6]},
    light: {name: 'Light', speed: [1.5, 3]},
    fresh: {name: 'Fresh', speed: [3.5, 5]},
    strong: {name: 'Strong', speed: [5.5, 7]},
    any: {name: 'Surprise', speed: [0.3, 6]}
};
// degrees: 0 = straight from behind, 180 = straight against, 90 = from the near bank, -90 = from the far bank
const FROM = {
    tail: {name: 'Tailwind', at: random => (random() - 0.5) * 50},
    side: {name: 'Side wind', at: random => (random() < 0.5 ? -90 : 90) + (random() - 0.5) * 40},
    head: {name: 'Headwind', at: random => 180 + (random() - 0.5) * 50},
    // The Bosbaan runs from west to east and the wind is mostly south-west: from behind, from the near bank.
    any: {name: 'Surprise', at: random => random() < 0.55 ? 45 + (random() - 0.5) * 50 : (random() - 0.5) * 360}
};
// per 500 m in every lane
const CRABS = {none: {name: 'None', count: 0}, few: {name: 'A few', count: 1}, many: {name: 'Many', count: 3}};
const DISTANCES = {500: {name: '500 m'}, 1000: {name: '1000 m'}, 2000: {name: '2000 m'}};
// every choice of the race screen: [question, answers, the answer at first]
const CHOICES = {
    distance: ['Distance', DISTANCES, '500'], level: ['Opponents', LEVELS, 'normal'],
    wind: ['Wind', WIND, 'light'], from: ['Wind direction', FROM, 'any'], crabs: ['Crabs in the water', CRABS, 'few']
};

const LANES = 6, GUST = 26;      // m, half the distance between two gusts

class Conditions {
    constructor(wind, from, random = Math.random) {
        const [low, high] = WIND[wind].speed;
        this.speed = low + (high - low) * random();
        const angle = FROM[from].at(random);
        this.x = this.speed * Math.cos(angle * Math.PI / 180);     // where it blows to: along the course
        this.y = -this.speed * Math.sin(angle * Math.PI / 180);    // and across, positive = towards the near bank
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
function crabs(amount, distance, random = Math.random) {
    const n = Math.round(CRABS[amount].count * distance / 500), from = 90, room = (distance - 30 - from) / n;
    return Array.from({length: n}, (_, i) => ({x: from + room * (i + 0.15 + 0.7 * random()), side: random() < 0.5 ? -1 : 1}));
}

const api = {LEVELS, WIND, FROM, CRABS, CHOICES, Conditions, crabs};
if (typeof module !== 'undefined') module.exports = api; else root.Course = api;
})(typeof window === 'undefined' ? globalThis : window);
