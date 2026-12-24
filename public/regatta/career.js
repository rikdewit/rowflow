// The career: story, weeks, training, money and races of chapter 1. No drawing: also runs in node.
(function(root) {
const {CATALOG, GEARING, TOP, build} = typeof module !== 'undefined' ? require('./setup.js') : root.Setup;

const LOOK = {name: '', skin: '#f3c7a2', hair: '#5a3a22', style: 'short', suit: '#12303a', trim: '#ffd21f',
    boat: '#b9783f', blade: '#ffd21f'};
const FIRST_BOAT = {hull: 'wide', material: 'cedar', oars: 'spoon', gearing: 'middle'};
const ACTIONS = 3;

function newGame() {
    return {v: 1, step: 'intro', look: {...LOOK}, boat: {...FIRST_BOAT}, owned: ['wide', 'cedar', 'spoon'], money: 30,
        stats: {legs: 3, back: 3, arms: 3, stamina: 3}, tired: 0, week: 1, actions: ACTIONS, race: 0, pages: 1, done: false, results: []};
}

// what an action does. score 0-1 is how well you did it; even a poor session helps a bit
const TRAINING = {
    erg: {name: 'Erg', tired: 16, gain: {legs: 0.6, back: 0.6, arms: 0.6, stamina: 0.5}},
    legs: {name: 'Legs', tired: 20, gain: {legs: 2}},
    back: {name: 'Back', tired: 20, gain: {back: 2}},
    arms: {name: 'Arms', tired: 20, gain: {arms: 2}},
    cardio: {name: 'Cardio', tired: 14, gain: {stamina: 1.4}}
};
const JOB = {pay: 45, tired: 6};
const REST = 45;

function train(game, kind, score) {
    const t = TRAINING[kind], gains = {};
    for (const k in t.gain) {
        // the better you are, the slower it goes
        const add = t.gain[k] * (0.4 + 0.6 * score) * (1 - 0.6 * game.stats[k] / TOP);
        gains[k] = [game.stats[k], Math.min(TOP, game.stats[k] + add)];
        game.stats[k] = gains[k][1];
    }
    game.tired = Math.min(100, game.tired + t.tired);
    game.actions--;
    return gains;
}
function job(game, score) {
    const pay = Math.round(JOB.pay * (0.5 + 0.5 * score));
    game.money += pay; game.tired = Math.min(100, game.tired + JOB.tired); game.actions--;
    return pay;
}
function rest(game) { game.tired = Math.max(0, game.tired - REST); game.actions--; }

const find = part => { for (const slot in CATALOG) if (part in CATALOG[slot] && part !== 'name') return slot; };
// fits a part, and buys it first if needed. Returns what happened.
function fit(game, part) {
    const slot = find(part);
    if (!game.owned.includes(part)) {
        const price = CATALOG[slot][part].price;
        if (game.money < price) return 'poor';
        game.money -= price; game.owned.push(part); game.boat[slot] = part;
        return 'bought';
    }
    if (game.boat[slot] === part) return 'same';
    game.boat[slot] = part;
    return 'fitted';
}

// 0-1: a normal week doesn't hurt, three hard sessions without rest do
const tiredness = game => Math.max(0, Math.min(1, (game.tired - 30) / 70));
const params = game => build({stats: game.stats, boat: game.boat, tired: tiredness(game)});
const freshness = game => 1 - 0.4 * tiredness(game);

// level: skills of the opponents (0-20); error: s of timing noise
const RACES = [
    {name: 'Canal sprint', distance: 250, pay: [100, 75, 55, 40, 30, 20], rivals: [['Lindqvist', 2, 0.055], ['Bas', 1, 0.1], ['Fenna', 2, 0.09], ['Joris', 0, 0.1], ['Mo', 1, 0.095]]},
    {name: 'Reed Lake regatta', distance: 500, pay: [150, 115, 85, 60, 45, 30], rivals: [['Lindqvist', 3, 0.055], ['Tilde', 3, 0.08], ['Fenna', 3, 0.085], ['Bas', 2, 0.095], ['Mo', 2, 0.09]]},
    {name: 'The village race', distance: 500, pay: [250, 180, 130, 90, 60, 40], rivals: [['Vos', 9, 0.05], ['Lindqvist', 4, 0.055], ['Tilde', 4, 0.075], ['Fenna', 4, 0.08], ['Joris', 2, 0.09]]}
];
const LOCALS = {
    Bas: {color: '#e8e2d2', shade: '#b5ac94', blade: '#3f7a43', suit: '#3f7a43', trim: '#ffffff', hair: '#8a5a2c', skin: '#f3c7a2', style: 'cap', plan: [[0, 35, ''], [0.75, 37, 'z']]},
    Fenna: {color: '#7a3f8c', shade: '#4a2456', blade: '#f3c7e0', suit: '#552963', trim: '#f3c7e0', hair: '#c9522c', skin: '#f6d3b5', style: 'long', plan: [[0, 34, ''], [0.7, 36, 'x']]},
    Joris: {color: '#f08a3c', shade: '#b05c1c', blade: '#12303a', suit: '#b05c1c', trim: '#12303a', hair: '#e8c66a', skin: '#e8b48c', style: 'short', plan: [[0, 40, 'zxc'], [0.4, 32, '']]},
    Mo: {color: '#2fa36b', shade: '#1f7049', blade: '#ffd21f', suit: '#14573a', trim: '#ffd21f', hair: '#1b1512', skin: '#8a5a3c', style: 'curls', plan: [[0, 34, 'c'], [0.2, 33, ''], [0.8, 36, 'c']]},
    Tilde: {color: '#8fdcec', shade: '#5aa7b8', blade: '#e2412f', suit: '#2b5fa8', trim: '#ffffff', hair: '#3a2418', skin: '#c98a5e', style: 'bun', plan: [[0, 35, 'x'], [0.1, 34, ''], [0.8, 37, 'xc']]}
};
const rivalParams = level => build({stats: {legs: level, back: level, arms: level, stamina: level}, boat: FIRST_BOAT});

// result: {place, beat: [names], out: disqualified}. Returns {pay, story, won, prize}
function finishRace(game, result) {
    const race = RACES[game.race], pay = result.out ? 0 : race.pay[result.place - 1];
    game.money += pay;
    game.results.push({week: game.week, race: race.name, place: result.out ? null : result.place, time: result.time});
    const won = game.race < 2 || (!result.out && result.beat.includes('Vos'));
    let prize = null, story;
    if (game.race === 2) {
        if (won && !game.done) {
            prize = game.owned.includes('glass') ? 150 : 'glass';
            if (prize === 'glass') game.owned.push('glass'); else game.money += prize;
            game.done = true; story = prize === 'glass' ? 'chapterEnd' : 'chapterEndCash';
        } else story = won ? 'again' : game.done ? 'rematchLost' : result.out ? 'lostToVosOut' : 'lostToVos';
        game.pages = Math.max(game.pages, 4);
    } else {
        story = (game.race === 0 ? 'afterSprint' : 'afterLake') + (result.out ? 'Out' : result.place === 1 ? 'Won' : '');
        game.race++;
        game.pages = Math.max(game.pages, game.race + 1);
    }
    game.week++; game.actions = ACTIONS; game.tired = Math.max(0, game.tired - 35);
    return {pay, story, won, prize};
}

// [who, words]. No name: the story itself.
const STORY = {
    intro: [
        ['', 'A letter from a notary. Wim, a rower you met once as a child, has left you his shed on the canal.'],
        ['', 'The door sticks. Inside: dust, cobwebs, an old rowing machine and a wooden skiff with a hole in it.'],
        ['', 'On the wall hangs a photo of a world final. Wim finished second, a tenth of a second behind. Under it lies a notebook.'],
        ['Lindqvist', 'Hey! Is somebody finally opening that door? I row past here every morning. I’m Lindqvist.'],
        ['Lindqvist', 'Wim’s skiff can still float, you know. Fix the hole and I’ll show you the canal. What do you look like in rowing kit, anyway?']
    ],
    repair: [['Lindqvist', 'Everything you need is lying around. Drag the pieces to where they belong.']],
    repaired: [
        ['Lindqvist', 'She floats! Not fast, but wide and patient. Good for learning.'],
        ['Lindqvist', 'There’s a sprint on the canal this week. Three things fit in a week, so choose well: train, earn some money, or rest.'],
        ['', 'Wim’s notebook, page 1: “A clean stroke beats a strong one. Blades in when you are fully forward, out when your hands reach your body.”']
    ],
    afterSprint: [
        ['Lindqvist', 'Your first race is done, and you stayed dry! See how your puddles got darker towards the end?'],
        ['Lindqvist', 'Next up is Reed Lake, 500 metres. Twice as long, so don’t empty yourself in the first half.'],
        ['', 'Notebook, page 2: “The first stroke is a conversation, not an argument. Push too hard and the water lets go of you.”']
    ],
    afterSprintWon: [
        ['Lindqvist', 'You won? You WON! In Wim’s old tub! I need to train harder.'],
        ['Lindqvist', 'Next up is Reed Lake, 500 metres. Twice as long, so don’t empty yourself in the first half.'],
        ['', 'Notebook, page 2: “The first stroke is a conversation, not an argument. Push too hard and the water lets go of you.”']
    ],
    afterSprintOut: [
        ['Lindqvist', 'Two false starts. It happens to everybody once. Watch the light, not the others.'],
        ['Lindqvist', 'Next up is Reed Lake, 500 metres. No prize money this time, but a job at the club pays too.'],
        ['', 'Notebook, page 2: “The first stroke is a conversation, not an argument. Push too hard and the water lets go of you.”']
    ],
    afterLake: [
        ['Vos', 'So you’re the one with Wim’s boat. Cute. I’ve won the village race four times in a row.'],
        ['Vos', 'You’ll recognise me. I’m the one you see from behind.'],
        ['Lindqvist', 'Vos goes off like a rocket, and pays for it later. Don’t chase. Wait.'],
        ['', 'Notebook, page 3: “Spend your back and arms at the start and the finish. In between, let them rest. The race is won by whoever has something left.”']
    ],
    lostToVos: [
        ['Vos', 'Another one for me. Same time next week? I’m always happy to win again.'],
        ['Lindqvist', 'You were closer than you think. The club runs the race again next week. Train what felt empty first.'],
        ['', 'Notebook, page 4: “I lost my final in the first hundred metres, not the last. I was tired before I started.”']
    ],
    chapterEnd: [
        ['Vos', '... You waited. You actually waited for me to break.'],
        ['Vos', 'Fine. You earned it. There’s a fibreglass hull behind my garage, take it before I change my mind.'],
        ['Lindqvist', 'And look what was in the letterbox: an invitation to the national season! Okafor rows there. Nobody sees Okafor coming.'],
        ['', 'Notebook, page 4: “I lost my final in the first hundred metres, not the last. I was tired before I started.”'],
        ['', 'End of chapter 1. You can keep training, tuning your boat and racing in the village.']
    ],
    rematchLost: [['Vos', 'Ha! That one was mine. We’re not done yet, you and I.']],
    again: [['Vos', 'Again?! Next week. I want a rematch.']]
};
STORY.afterLakeWon = [['Lindqvist', 'First on Reed Lake! People are starting to ask who you are.'], ...STORY.afterLake];
STORY.afterLakeOut = [['Lindqvist', 'Two false starts... Breathe. Wait for green, then go.'], ...STORY.afterLake];

STORY.lostToVosOut = [['Lindqvist', 'Two false starts, today of all days. The club runs the race again next week. Wait for green.'], STORY.lostToVos[2]];
STORY.chapterEndCash = STORY.chapterEnd.map((l, i) => i === 1 ? ['Vos', 'Fine. You earned it. Here, 150 from my winnings. Buy something fast with it.'] : l);

const PAGES = [
    ['A clean stroke beats a strong one', 'Blades in when you are fully forward, out when your hands reach your body. Big dark puddles mean you did it right.'],
    ['The first stroke', 'Start without Z, X or C. In a slow boat the blades tear loose. Add power from the second stroke, and keep the first ones short.'],
    ['Something left', 'Use X and C at the start and the finish. In between, take long strokes at a lower rate, and your back and arms come back.'],
    ['Rested at the start', 'I lost my final in the first hundred metres. I was tired before I started. Rest in the last week.']
];

const api = {newGame, train, job, rest, fit, find, params, freshness, tiredness, rivalParams, finishRace,
    TRAINING, JOB, REST, RACES, LOCALS, STORY, PAGES, ACTIONS, LOOK, FIRST_BOAT};
if (typeof module !== 'undefined') module.exports = api; else root.Career = api;
})(typeof window === 'undefined' ? globalThis : window);
