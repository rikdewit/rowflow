// Physics and physiology of one single scull. No drawing, no input: also runs in node.
// The rower does three things: takeCatch(), extra power during the drive, and release().
// Extra power goes with push() and unpush(), on whatever part of the body is working.
// Sources for the numbers are in docs/regatta-design.md.
(function(root) {

const PARTS = ['legs', 'back', 'arms'];

const P = {
    ROWER: 85, BOAT: 17,          // kg
    DRAG: 2.95,                   // N per (m/s)^2 on the hull
    GEAR: 0.36,                   // blade force / handle force
    LENGTH: 1.55,                 // m the handle travels in a full stroke
    FORCE: 640,                   // N on the handles when fresh, at power 1
    GRIP: [62, 260],              // how well the blades hold the water, without and with flow
    // Clean strokes build up flow, and clean strokes with a push build it faster and higher. A tiny miss is free, and from there
    // the loss grows evenly with the miss, right when you make it. What you have stays until then.
    // gain: part of what is missing that a clean stroke adds. calm: how far that goes without a push. push: how much faster with one.
    // close: s beyond the free margin that costs nothing. miss: s from there to a complete miss. loss: the part that one takes.
    // crab: what is left after one. effort: energy a stroke costs without and with full flow
    FLOW: {start: 0.4, gain: 0.17, calm: 0.8, push: 1.2, close: 0.04, miss: 0.20, loss: 0.85, crab: 0.05, effort: [1.08, 0.84]},
    TRAVEL: {legs: 0.44, back: 0.28, arms: 0.28},    // part of the handle travel
    STRENGTH: {legs: 0.98, back: 0.93, arms: 0.88},
    WORK: {legs: 0.46, back: 0.275, arms: 0.265},    // part of the work: TRAVEL x STRENGTH
    // The parts overlap: the back joins at this part of the leg drive, the arms at this part of the back swing
    JOIN: 0.45, JOIN_ARMS: 0.35,
    // but a push goes to one part after the other: legs until they are this far, then the back until it is this far, then the arms
    TURN: {legs: 0.83, back: 0.76},
    ANGLE: [50, -58],             // degrees of the oar at the catch and at the finish
    LIFT_SPEED: 4.5,               // m/s where the blade works fully as a wing
    LIFT: 0.65,                   // how much of the lost angle that wing gives back
    STILL_GRIP: 0.25,             // grip in still water, as part of the grip at speed
    STILL_ANGLE: 2,               // how much worse that gets away from square
    CROUCH: [0.02, 0.75],         // leg strength when fully compressed: boat lying still, boat at speed
    CROUCH_TO: 0.9,               // part of the leg drive where that weakness is over
    HOLDS: [140, 40],             // N the water can hold on the blades: lying still, and extra per m/s
    TEAR: 0.7,                    // how much of that is lost when you push far beyond it
    BURY: 0.14,                   // s before the blades are fully in the water
    SHOOT: 10,                    // how fast the legs shoot away when they push before that
    STRAIN: 2,                    // extra cost for back and arms per lost part of the leg drive
    RISE_DRAG: 0.20,              // drag that disappears when the hull is lifted fully
    RISE_BASE: 0.46,              // lift of a clean stroke without focus
    RISE_PART: {legs: 0.28, back: 0.17, arms: 0.13},   // what a well-timed press of each part adds. Less than 1 in all: the top needs a tailwind too
    RISE_LATE: {legs: 0.22, back: 0.35, arms: 0.4},    // how fast that is lost when you press late, as part of that movement
    RISE_UP: 0.26, RISE_DOWN: 1.3,  // s to lift, s to settle again
    RISE_STUCK: 0.18,             // s to settle when the blades stay in after the stroke is done
    DIP: 1.5,                     // how much a drop in pressure costs the lift
    PRESSURE: 0.75,               // force of a normal stroke, as part of FORCE
    FOCUS: {legs: 0.70, back: 0.95, arms: 0.85},     // extra strength when you focus on that part
    FOCUS_COST: {legs: 0.45, back: 0.50, arms: 0.65},  // extra energy for the same work; every press pays for the whole stroke
    LIFTED: {back: [0.55, 1.45], arms: [0.55, 1.45]},   // what focus gives: hull low in the water, hull fully lifted
    BITE: 0.8,                    // extra effect of back and arms in a slow boat at a high rate
    BITE_HOLD: 0.9,               // how much better the water holds then: back and arms pull with the oars nearly square
    BITE_SPEED: [2.5, 5.5],       // m/s: full effect below the first, none above the second
    BITE_RATE: [28, 38],          // strokes per minute: none below the first, full above the second
    FOCUS_NEEDS: 0.7,             // part of the reserve it takes; below that the extra fades away
    FOCUS_EARLY: 0.25,            // how far before its turn a part can be pressed; earlier hardly helps
    TANK: {legs: 0.50, back: 0.29, arms: 0.21},      // each part's share of the reserve
    SUPPLY: {legs: 325, back: 162, arms: 130},       // W every part gets back all the time; what it uses comes off that
    MOVE: {legs: 0.7, back: 0.2, arms: 0.1},        // who pays for moving the body up and down the slide
    MOVE_COST: 200,               // W for that at rate 34; it grows with the cube of the rate
    SLIDE: {legs: 0.55, back: 0.20, arms: 0.02},     // m the rower's mass moves
    RESERVE: 26000,               // J that can be spent above the supply. The same body for every distance: a short race only asks for another plan
    TIRED_FROM: 0.45,             // part of the reserve where strength starts to drop
    EMPTY: 0.52,                  // strength that is left with nothing in reserve
    CATCH_FREE: 0.04,             // s of catch error that costs nothing
    CATCH_MISS: 0.45,             // part of the stroke lost with a catch 0.25 s off
    FINISH: 0.08,                 // s the hands still travel to the body after the arms have done their work
    FINISH_PULL: 130,             // N at the start of that
    RELEASE_FREE: 0.07,           // s of release error that costs nothing when you are early
    RELEASE_LATE: 0.5,            // part of that when you are late: the oar has stopped
    WASH: 9,                      // N per m/s that water dragged along at the release brakes the boat
    WASH_NORMAL: 0.13,            // s that lasts in a stroke without focus
    WASH_EARLY: 1.2,              // s it lasts per s that the focus was let go before the release
    WASH_MAX: 0.5,                // s, the longest it can last
    WASH_SINK: 0.45,              // s for the lift to settle meanwhile
    // A sprint: short strokes at a high rate. A strong push that starts on time makes up for an early catch.
    // most: part of the loss it wins back; from, to: s too early where that starts to fade, and where nothing is left of it
    SPRINT: {most: 0.9, from: 0.2, to: 0.36, weak: 1.3, full: 0.12, power: 0.60, holds: 0.90, cost: -0.33},
    // full: s too early for the whole sprint: more power, more hold on the water, and less energy per joule, but far more joules per second. weak: force that an early catch without a push loses, per part of the stroke in CATCH_MISS
    // A quick stroke: an early catch, and then a push that leaves the legs out. Back and arms snap the short stroke away, so you are
    // forward again sooner, and it makes up for the early catch like a sprint does. After a good catch such a push is an ordinary one.
    // back, arms: how quick a push with that part makes it. power: more force, holds: more hold on the water, cost: less
    // energy per joule, but at this rate back and arms are still empty in about ten seconds
    QUICK: {back: 1, arms: 1, power: 1.0, holds: 2.0, cost: -0.55},
    TEN: {flow: 0.6, strokes: 10},  // a power ten: the flow you need at a marker, and how long it lasts
    CRAB_FROM: 0.12,              // s after the end of the stroke where the water can grab the blade
    CRAB_RISK: 22,                // how fast that risk grows with every moment longer. Without a late release there is none
    CRAB_TIRED: 1.5,              // extra risk with empty arms: they hold the oars
    CRAB_ARMS: 3,                 // extra risk when the arms are more tired than legs and back
    CRAB_WARN: 2.3,               // from this much more risk the arms bar blinks
    CRAB_SLOW: 3.2,               // s to get the oar back without help
    CRAB_TAP: 0.09,               // part of that done by one press
    CRAB_BRAKE: 38,               // N per m/s while the blade is stuck
    AIR: 0.29,                    // N per (m/s)^2 of the wind on boat and rower
    SURF: {force: 45, full: 0.5}, // N forward on the waves of the launch, all of it from this height
    // Swans: a blade that goes in within `reach` m makes one of them angry. It comes after you, this much faster than you were
    // rowing, from `gap` m behind. Row faster than that until it has had enough (s), or it bites: that costs flow and speed
    SWANS: {reach: 2.2, faster: 1.12, gap: 3.6, lasts: 8, away: 3, flow: 0.6, brake: 0.85, proud: 0.2},
    // the air of a plane rolls over your lane. A stroke this clean gets carried by it (N), for about `fade` s; one this bad loses flow, or the oar
    BLAST: {clean: 0.72, bad: 0.4, force: 50, fade: 2, flow: 0.7, crab: 0.35},
    WAVES: {drag: 0.05, wake: 0.4, timing: 0.25, lift: 0.12, crab: 0.6},   // in the highest waves: extra drag, more against the waves of a pleasure boat, less room in your timing, less lift, more risk
    // Wind on the rower, at its full effect from 5 m/s. Two parts that add up: along the boat and across it.
    BREEZE: {full: 5,
        // against you: every part has to push harder. Legs can take that, back and arms can't.
        weak: {legs: 0, back: 0.03, arms: 0.08},        // force they lose
        push: {legs: 0, back: 0.25, arms: 0.40},        // and they have less left for a push
        strain: {legs: 1.2, back: 1.0, arms: 0.9},   // extra energy it costs. The oars move slower, but the load is held longer
        brace: 0.70,                      // but a push with the legs costs less extra: there is more to push against
        stall: 130,                       // N that holds the boat at the very end of a stroke, where only the arms are left
        tired: [0.14, 0.12],              // strength that empty muscles lose on top, and how much sooner it starts
        open: 0.24,                       // s you may then let go before the end without spilling water
        hold: 1.3,                        // but with a fresh back and arms: extra pull at the finish, because the heavy blades still have something to hang on to
        hung: [0.60, 0.2],                // reserve of back and arms where they start to get stuck, and where they are stuck completely
        // behind you: the boat is carried along
        ease: 0.12,                       // energy saved during the stroke, not while you push
        lift: 0.30,                       // how much easier the hull comes up
        bury: 0.35,                       // how much sooner the blades hold, so how much sooner you can push
        early: 0.25,                      // how much sooner the push has to come for the lift, as part of the leg drive
        run: 0.5,                         // room for a late catch or release that is lost: the boat outruns your blades
        tap: 0.05,                        // s you may take them out sooner
        // both: a longer stroke at the front. Against the wind you get it by waiting, braced on your legs; reachTime is the s that takes.
        // With the wind behind you it comes by itself in the last bit of the slide, and waiting only misses water.
        reach: 0.10, reachTime: 0.15,
        // across: keeping the boat level
        balance: {legs: 45, back: 28, arms: 24},        // W, all the time
        timing: 0.45},                    // room that is lost in the timing of catch and release
    BLADE: [-6.97, 3.3],          // m: from the bow ball to the oarlocks, and how far the blade reaches from there. As drawn
    PINCH: 0.7,                   // m around a crab where a blade that goes in lands on it. As drawn
    PUDDLE: {size: 1.3, life: 8, loss: 0.12},   // m, s: puddles of others; loss: force that both blades lose in fresh ones
    // s the recovery takes. It follows the stroke before it: a hard one and a fast boat throw you forward.
    // usual: after a normal stroke (force, N) at a normal speed (m/s). hard: s less per time that force on top. fast: s less per m/s.
    // short: s less after a sprint stroke, quick: after an early catch and a push without the legs. follows: how much of the change comes right after that one stroke
    RUSH: {usual: 0.93, force: 610, speed: 5, hard: 0.28, fast: 0.05, short: 0.12, quick: 0.05, follows: 0.8,
        part: {legs: 0.2, back: 0.6, arms: 1.4}},       // how much the force of each part counts: a quick finish sets the rate, a leg drive hardly,
    PACE: [0.5, 1.2]              // s, fastest and slowest recovery
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const glide = x => 0.5 * smooth(x) + 0.5 * clamp(x, 0, 1);
const timingScore = (error, free) => Math.exp(-Math.pow(Math.max(0, Math.abs(error) - free) / 0.11, 2));

class Sculler {
    // params: this rower's own numbers (see setup.js); start: how rested, 0-1
    constructor(distance, random = Math.random, params = P, start = 1) {
        this.p = params;
        this.random = random;
        this.goal = distance;
        this.reserveMax = this.p.RESERVE;
        this.reserve = {};        // J left per part of the body
        this.trend = {legs: 0, back: 0, arms: 0};   // W leaving the reserve over the last strokes, negative = recovering
        this.power = {};          // W per part, smoothed
        for (const part of PARTS) {
            this.reserve[part] = this.reserveMax * this.p.TANK[part] * start;
            this.power[part] = 0;
        }
        this.distance = 0;
        this.speed = 0;           // of boat and rower together
        this.hull = 0;            // of the hull, which surges under the rower
        this.time = 0;
        this.finishTime = null;

        // 0 = at the catch, 1 = at the finish. The first stroke starts at half slide.
        this.legs = 0.5; this.back = 0; this.arms = 0;
        this.phase = 'ready';     // ready, drive, recovery
        this.phaseTime = 0;
        this.slide = 1;           // progress of the recovery
        this.waiting = 0;         // s sat at the front without taking the catch
        this.pace = 0.85;         // s the recovery takes, see RUSH
        this.rate = 0;            // strokes per minute
        this.lastCatch = null;
        this.slid = 1;            // how much of the slide the last recovery used
        this.flow = this.p.FLOW.start;    // 0-1, see FLOW
        this.held = {};           // parts with the focus on them right now
        this.pushing = false;     // the push button is down
        this.wash = null;         // after the release, while water is dragged along: {until, age}
        this.load = 0;            // pressure on the oars, 1 = FORCE
        this.rise = 0;            // how far the hull is lifted out of the water, 0-1
        this.water = null;        // wind and waves of the day (Conditions in course.js)
        this.lane = 0;
        this.wake = 0;            // waves of a pleasure boat, 0-1: they slow you down
        this.families = [];       // swans in this lane: {x, lane, turn, angry}
        this.chase = null;        // an angry swan: {speed, gap, age, over}
        this.cruise = 0;          // speed over the last seconds
        this.blast = 0;           // 0-1: air of a plane, right now
        this.carried = 0;         // 0-1: how much of it you caught
        this.surf = 0;            // waves of the umpire's launch, 0-1: they carry you
        this.wind = 0;            // m/s against you right now
        this.lean = 0;            // -1 a strong tailwind, 1 a strong headwind; follows the gusts
        this.cross = 0;           // 0-1, wind from the side
        this.follow = 0;          // s of the finish that are done, after the handle has got to 1
        this.reach = 0;           // extra length at the front, with the wind along the boat
        this.animals = [];        // crabs on the lines of this lane, shared with the lane next to it: {x, line, hit, by}
        this.crab = null;         // while an oar is stuck: {side, freed 0-1, age}
        this.crabs = 0;
        this.puddles = [];        // where this boat left them: {x, time}
        this.neighbours = [];     // the boats next to this one
        this.dirt = 0;            // blades in their puddles, averaged over the last strokes
        this.strokes = [];        // report per stroke
        this.markers = [];        // m: at each of these you can earn a power ten
        this.passed = 0;          // how many of them are behind you
        this.tenReady = false;    // earned, until the next marker
        this.tenUntil = 0;        // it lasts until this many strokes
        this.tens = 0;            // used
    }

    get handle() {
        return this.legs * this.p.TRAVEL.legs + this.back * this.p.TRAVEL.back + this.arms * this.p.TRAVEL.arms - this.reach;
    }
    get late() { return this.p.RELEASE_LATE * (1 - this.p.BREEZE.run * Math.max(0, -this.lean)); }    // room for a late release, as part of the room for an early one
    get finishTakes() { return this.p.FINISH; }
    get bury() { return this.p.BURY * (1 - this.p.BREEZE.bury * Math.max(0, -this.lean)); }     // s before the blades are fully in
    // 0-1: back and arms too tired to hang on to the end of the stroke against the wind
    get hung() { const [from, to] = this.p.BREEZE.hung; return smooth((from - (this.fresh('back') + this.fresh('arms')) / 2) / (from - to)); }
    // where the oars are drawn: goes on until the finish is done
    get oar() { return this.handle * 0.9 + 0.1 * this.follow / this.p.FINISH; }
    // s to the moment the oars are done: negative is before it, positive after it
    get past() {
        const s = this.stroke;
        if (s.dragged > 0) return s.dragged;
        const pace = this.handle > s.start + 0.05 ? this.phaseTime / (this.handle - s.start) : 0.8;
        return -(this.handle > 0.999 ? 0 : (1 - this.handle) * pace) - (this.finishTakes - this.follow);
    }
    fresh(part) { return this.reserve[part] / (this.reserveMax * this.p.TANK[part]); }
    get freshness() { return PARTS.reduce((sum, part) => sum + this.reserve[part], 0) / this.reserveMax; }
    // Against the wind you feel it sooner, and there is less left.
    strength(part) {
        const against = Math.max(0, this.lean), empty = this.p.EMPTY - this.p.BREEZE.tired[0] * against;
        return empty + (1 - empty) * smooth(this.fresh(part) / (this.p.TIRED_FROM + this.p.BREEZE.tired[1] * against));
    }

    // how much more likely a crab is; what counts most is arms that are worse off than the rest
    get crabFactor() {
        const arms = this.fresh('arms'), rest = (this.fresh('legs') + this.fresh('back')) / 2;
        return 1 + this.p.CRAB_TIRED * (1 - arms) + this.p.CRAB_ARMS * Math.max(0, rest - arms);
    }

    get weakGrip() { return this.crabFactor > this.p.CRAB_WARN; }

    // blades in
    takeCatch() {
        if (this.phase === 'drive' || this.phase === 'crab') return false;
        if (this.phase === 'recovery' && this.slide < 0.45) return false;
        const s = this.stroke = {start: this.handle, first: this.phase === 'ready', dragged: 0, catchError: 0,
            pressed: {}, timed: {}, off: {}, offError: null, on: {legs: 0, back: 0, arms: 0}, work: {legs: 0, back: 0, arms: 0}, useful: 0,
            turned: {}, pull: 0, entry: this.bladeAt, depth: 0, lost: 0, peak: 0, dip: 0, rise: 0, torn: 0, tearing: false};
        if (this.phase === 'recovery') {
            // seconds: negative is early, positive is late
            const raw = this.waiting > 0 ? this.waiting : -(1 - this.slide) * this.recoveryLength();
            s.catchError = raw > 0 ? Math.max(0, raw - this.p.BREEZE.reachTime * Math.max(0, this.lean)) : raw;
            s.recovery = this.phaseTime;
            this.rate = 60 / (this.time - this.lastCatch);
        }
        // the water a blade misses is boat speed x time, so in a slow boat a hasty catch is free
        const missed = s.catchError * clamp(this.speed / 4.5, 0, 1);
        const free = this.p.CATCH_FREE * this.calm * (missed > 0 ? 1 - this.p.BREEZE.run * Math.max(0, -this.lean) : 1);
        s.miss = clamp((Math.abs(missed) - free) / 0.21, 0, 1) * this.p.CATCH_MISS;
        s.catchScore = timingScore(missed, free);
        // too late: the blades miss the first part. Too early: they go in while you still slide forward, and hold less all the way
        s.weak = missed < 0 ? s.miss : 0;
        if (missed < 0) s.miss = 0;
        s.legsAt = this.legs;
        s.burst = 0;              // 0-1: a sprint stroke
        s.quick = 0;              // 0-1: an early catch and a push with only back and arms
        // too early: what it costs depends on your push, so that is settled at the release
        s.early = missed < 0 ? 1 - smooth((-missed - this.p.SPRINT.from) / (this.p.SPRINT.to - this.p.SPRINT.from)) : 0;
        if (missed > 0) this.slip(s.catchScore);
        this.lastCatch = this.time;
        this.slid = this.phase === 'recovery' ? this.from.legs - this.legs : 0.5;
        this.held = {};
        this.wash = null;
        this.phase = 'drive';
        this.phaseTime = 0;
        s.blast = this.blast;
        const family = this.families.find(f => !f.angry && Math.abs(s.entry - f.x) <= this.p.SWANS.reach);
        if (family && !this.remote) this.anger(family);
        return true;
    }

    // Called by engage(): puts extra power of this stroke on one part of the body. Returns how well it was timed, 0-1:
    // best the moment that part starts to work. Later leaves less of it, earlier is mostly wasted.
    // Once per part per stroke.
    focus(part) {
        if (this.phase !== 'drive' || part in this.stroke.pressed || this[part] >= 1) return null;
        const early = part === 'legs' ? 0 : part === 'back' ? this.p.TURN.legs - this.legs : this.p.TURN.back - this.back;
        const score = Math.exp(-Math.pow(Math.max(0, early) / this.p.FOCUS_EARLY, 2));
        this.stroke.pressed[part] = score;
        // for the lift the press must not be late either
        const late = Math.max(0, this[part] - (part === 'legs' ? 0.42 + this.stroke.legsAt - this.p.BREEZE.early * Math.max(0, -this.lean) : this.stroke.turned[part] + 0.05));   // the blades are in when the legs are about a third down
        this.stroke.timed[part] = score * Math.exp(-Math.pow(late / this.p.RISE_LATE[part], 2));
        this.held[part] = true;
        if (this.stroke.early) if (part !== 'legs') this.snap(part, score); else if (Object.keys(this.stroke.pressed).length === 1) this.makeUp();
        return score;
    }

    // Ten strokes in which a push costs no more than a normal stroke. You earn one by passing a distance marker in good flow.
    get ten() { return Math.max(0, this.tenUntil - this.strokes.length); }
    powerTen() {
        if (!this.tenReady || this.finishTime !== null) return false;
        this.tenReady = false;
        this.tens++;
        this.tenUntil = this.strokes.length + this.p.TEN.strokes + (this.phase === 'drive' ? 1 : 0);     // the rest of this stroke comes for free
        return true;
    }

    // a push with strong legs, right when the blades are in, drives the boat away after an early catch
    makeUp() {
        const s = this.stroke, onTime = Math.exp(-Math.pow(Math.max(0, this.phaseTime - this.bury - 0.06) / 0.12, 2));
        const won = this.p.SPRINT.most * s.early * onTime * smooth(this.fresh('legs') / this.p.FOCUS_NEEDS) * clamp(1 - 3 * s.lost, 0, 1) * smooth(s.depth);
        s.weak *= 1 - won;
        s.burst = won / this.p.SPRINT.most * clamp(-s.catchError / this.p.SPRINT.full, 0, 1);
        s.catchScore = 1 - (1 - s.catchScore) * (1 - won);
    }

    // the other way to make up for an early catch: leave the legs out, and snap the short stroke away with back and arms
    snap(part, score) {
        const s = this.stroke;
        if ('legs' in s.pressed) return;
        const well = s.early * score * smooth(this.fresh(part) / this.p.FOCUS_NEEDS), won = this.p.SPRINT.most * well;
        s.weak *= 1 - won;
        s.catchScore = 1 - (1 - s.catchScore) * (1 - won);
        s.quick = Math.max(s.quick, this.p.QUICK[part] * well * clamp(-s.catchError / this.p.SPRINT.full, 0, 1));
    }

    // One button for all parts: from now on it helps the part that is working, until unpush().
    push() {
        this.pushing = true;
        if (this.phase === 'crab') this.crab.freed += this.p.CRAB_TAP;
    }
    unpush() {
        this.pushing = false;
        for (const part of PARTS) this.unfocus(part);
    }
    engage() {
        const s = this.stroke, turn = {legs: true, back: 'back' in s.turned, arms: 'arms' in s.turned};
        for (const part of PARTS) {
            if (this.phase !== 'drive' || !turn[part] || this.held[part] || this[part] >= 1) continue;
            // a push that starts late only helps the part that has just taken over
            if (!(part in s.pressed) && (part === 'legs' && turn.back && !(s.weak && this.legs < 0.9 && this.phaseTime < this.bury + 0.1) || part === 'back' && turn.arms)) continue;
            if (part in s.pressed) this.held[part] = true; else this.focus(part);
        }
    }

    // Lets go of the focus. Best together with the release: then the hands take the blades out clean.
    unfocus(part) {
        if (!this.held[part]) return;
        delete this.held[part];
        if (this.phase === 'drive') this.stroke.off[part] = this.time;
        else if (this.wash && !Object.keys(this.held).length) this.endWash();
    }
    // the last key came up after the blades did
    endWash() {
        const s = this.strokes[this.strokes.length - 1];
        if (s.offError === null || this.wash.age > -s.offError) s.offError = this.wash.age;
        this.wash.until = Math.max(this.wash.until, this.wash.age);
    }

    // a miss breaks the flow. score: of timingScore, turned back into the seconds beyond the free margin
    slip(score) {
        const {close, miss, loss} = this.p.FLOW, off = 0.11 * Math.sqrt(-Math.log(Math.max(score, 1e-9)));
        this.flow *= 1 - loss * clamp((off - close) / miss, 0, 1);
    }

    // blades out
    release() {
        if (this.phase !== 'drive') return false;
        const s = this.stroke;
        s.length = this.handle - s.start;
        s.time = this.phaseTime;
        s.ratio = s.recovery ? s.recovery / s.time : null;
        s.rate = this.rate;
        s.at = this.distance;
        // seconds: negative left water behind, positive let the blades drag
        const past = this.past;
        s.releaseError = past > 0 ? past : Math.min(0, past + (this.lean > 0 ? this.p.BREEZE.open * this.lean * this.hung : -this.p.BREEZE.tap * this.lean));
        s.releaseScore = timingScore(s.releaseError * clamp(this.speed / 4.5, 0, 1), this.p.RELEASE_FREE * this.calm * (past > 0 ? this.late : 1));
        // pushing before the blade was in
        s.pushScore = Math.exp(-Math.pow(s.lost / 0.2, 2));
        s.quality = Math.cbrt(s.catchScore * s.releaseScore * s.pushScore);
        if (s.catchError < 0) this.slip(s.catchScore);
        this.slip(s.releaseScore); this.slip(s.pushScore);
        // 0-1: how much of the stroke you pushed, and how well that started
        const {gain, calm, push} = this.p.FLOW, pushed = Object.keys(s.pressed).length / PARTS.length * (Object.values(s.timed)[0] || 0);
        this.flow += Math.max(0, calm + (1 - calm) * pushed - this.flow) * gain * (1 + push * pushed) * s.quality;
        // seconds: negative is let go before the release, positive after it
        const used = Object.keys(s.pressed), early = used.map(part => part in s.off ? this.time - s.off[part] : 0);
        s.offError = used.length && !Object.keys(this.held).length ? -Math.max(...early) : null;
        this.wash = {age: 0, until: this.p.WASH_NORMAL};
        if (used.length) {
            // stopping early is a choice; only together with the release the oars come out extra clean
            const gap = Object.keys(this.held).length ? 0 : this.time - Math.max(...Object.values(s.off));
            if (gap > 0.2) s.offError = null;
            this.wash.until = Math.min(this.p.WASH_NORMAL, this.p.WASH_EARLY * gap);
        }
        if (Math.max(s.blast, this.blast) > 0.3 && s.time > 0.3) this.ride(s);
        this.setPace(s);
        this.strokes.push(s);
        this.puddles.push({x: this.bladeAt, time: this.time});
        if (this.puddles.length > 8) this.puddles.shift();
        this.from = {legs: this.legs, back: this.back, arms: this.arms, follow: this.follow};
        this.phase = 'recovery';
        this.phaseTime = 0;
        this.slide = 0;
        this.waiting = 0;
        return true;
    }

    // ---- swans ----
    // would the next catch disturb them?
    scares(family) { return !family.angry && Math.abs(this.nextCatch - family.x) <= this.p.SWANS.reach; }
    anger(family) {
        family.angry = true;
        if (this.chase && !this.chase.over || this.finishTime !== null) return;
        const {faster, gap} = this.p.SWANS;
        this.chase = {family, speed: Math.max(3.4, this.cruise) * faster, gap, age: 0, over: null};
        this.chases = (this.chases || 0) + 1;
    }
    nip() { const c = this.chase; if (!c || c.over) return; c.over = 'bit'; c.age = 0; this.flow *= this.p.SWANS.flow; this.speed *= this.p.SWANS.brake; this.bites = (this.bites || 0) + 1; }
    shake() { const c = this.chase; if (!c || c.over) return; c.over = 'lost'; c.age = 0; this.flow += (1 - this.flow) * this.p.SWANS.proud; }
    flee(dt) {
        const c = this.chase, {lasts, gap, away} = this.p.SWANS;
        c.age += dt;
        if (c.over) { if (c.age > 3) this.chase = null; return; }
        c.gap = Math.max(this.remote ? 0.3 : 0, c.gap + (this.speed - c.speed) * dt);
        // in a friend race the rower's own phone says how it ends
        if (this.finishTime !== null || this.remote && c.age > lasts + 4) c.over = 'lost', c.age = 0;
        else if (!this.remote) if (c.gap <= 0) this.nip(); else if (c.age > lasts || c.gap > gap + away) this.shake();
    }

    // a stroke in the air of a plane
    ride(s) {
        const {clean, bad, flow, crab} = this.p.BLAST, well = Math.sqrt(s.catchScore * s.releaseScore);
        if (well >= clean) this.carried = 1;
        else if (well < bad) { this.flow *= flow; this.thrown = this.random() < crab * (1 - well / bad); }
    }

    // the water, or a crab, grabs one blade and throws the handle past the rower
    catchCrab(side = this.random() < 0.5 ? -1 : 1) {
        this.release();
        this.phase = 'crab';
        this.held = {};
        this.wash = null;
        this.crab = {side, freed: 0, age: 0};
        this.crabs++;
        this.flow *= this.p.FLOW.crab;
        this.rise = 0;
    }

    // returns the brake; the oar has to come back over before the rower can go forward again
    freeOar(dt) {
        const c = this.crab;
        c.age += dt;
        c.freed += dt / this.p.CRAB_SLOW;
        if (c.freed >= 1) {
            this.crab = null;
            this.phase = 'recovery';
            this.phaseTime = 0;
            return 0;
        }
        return -this.p.CRAB_BRAKE * (1 - c.freed) * this.speed;
    }

    step(dt) {
        this.time += dt;
        this.phaseTime += dt;
        this.wind = (this.water ? this.water.head(this.lane, this.distance, this.time) : 0);
        const full = this.p.BREEZE.full, side = this.water ? this.water.side(this.lane, this.distance, this.time) : 0;
        this.lean += (clamp(this.wind / full, -1, 1) - this.lean) * Math.min(1, dt / 0.8);
        this.cross += (clamp(side / full, 0, 1) - this.cross) * Math.min(1, dt / 0.8);
        const before = this.massPosition();
        const work = {legs: 0, back: 0, arms: 0};
        let blade = 0;

        if (this.phase !== 'drive') this.load *= Math.exp(-dt / 0.12);
        if (this.phase === 'drive') blade = this.drive(dt, work);
        else this.rise *= Math.exp(-dt / this.p.RISE_DOWN);
        if (this.phase === 'crab') blade = this.freeOar(dt);
        if (this.wash) {
            const w = this.wash, hanging = Object.keys(this.held).length > 0;
            w.age += dt;
            if (hanging && w.age >= this.p.WASH_MAX) { this.held = {}; this.endWash(); }
            if (hanging || w.age < w.until) {
                blade -= this.p.WASH * this.speed;
                this.rise *= Math.exp(-dt / this.p.WASH_SINK);
            } else this.wash = null;
        }
        if (this.phase === 'recovery') this.recover(dt);

        // the hull is pushed back when the rower moves to the bow, and runs on during the recovery
        const total = this.p.ROWER + this.p.BOAT;
        this.hull = this.speed - this.p.ROWER / total * (this.massPosition() - before) / dt;
        const air = this.hull + this.wind;
        const drag = this.p.DRAG * (1 - this.p.RISE_DRAG * this.rise) * (1 + this.p.WAVES.drag * this.chop + this.p.WAVES.wake * this.wake) * this.hull * Math.abs(this.hull) +
            this.p.AIR * (air * Math.abs(air) - this.hull * Math.abs(this.hull));    // DRAG counts still air already
        this.carried *= Math.exp(-dt / this.p.BLAST.fade);
        const surf = (this.p.SURF.force * this.surfing + this.p.BLAST.force * this.carried) * clamp(this.speed / 2, 0, 1);      // you have to row to catch a wave
        this.speed = Math.max(0, this.speed + (blade + surf - drag) / total * dt);
        this.distance += this.hull * dt;
        this.cruise += (this.speed - this.cruise) * Math.min(1, dt / 2.5);
        if (this.chase) this.flee(dt);
        if (this.thrown) { this.thrown = false; if (this.phase === 'recovery') this.catchCrab(); }

        if (this.distance >= this.markers[this.passed]) { this.passed++; this.tenReady = this.flow > this.p.TEN.flow; }
        this.tire(dt, work);
        if (this.finishTime === null && this.distance >= this.goal) this.finishTime = this.time;
    }

    massPosition() {
        return this.legs * this.p.SLIDE.legs + this.back * this.p.SLIDE.back + this.arms * this.p.SLIDE.arms;
    }

    get surfing() { return clamp(this.surf / this.p.SURF.full, 0, 1); }
    get chop() { return Math.min(1.6, (this.water ? this.water.chop : 0) + this.wake); }
    get calm() { return (1 - this.p.WAVES.timing * this.chop) * (1 - this.p.BREEZE.timing * this.cross); }     // waves and wind from the side leave less room in your timing
    // where the blades are along the course
    get bladeAt() {
        const angle = (this.p.ANGLE[0] + (this.p.ANGLE[1] - this.p.ANGLE[0]) * this.oar) * Math.PI / 180;     // the drawing uses the same
        return this.distance + this.p.BLADE[0] + this.p.BLADE[1] * Math.sin(angle);
    }

    // where the blades go in if you catch at your rhythm; while you wait at the front: where they go in right now
    get nextCatch() {
        if (this.phase === 'recovery' && this.slide >= 1) return this.bladeAt;
        const wait = this.phase === 'recovery' ? (1 - this.slide) * this.recoveryLength() : this.phase === 'drive' ? 0.65 * (1 - this.handle) + this.finishTakes - this.follow + this.recoveryLength() : 0;
        const surge = this.p.ROWER / (this.p.ROWER + this.p.BOAT) * this.massPosition();     // the hull runs on while the rower slides forward
        return this.distance + surge + this.speed * wait + this.p.BLADE[0] + this.p.BLADE[1] * Math.sin(this.p.ANGLE[0] * Math.PI / 180);
    }
    // would the next catch put a blade on it?
    willHit(animal) { return Math.abs(this.nextCatch - animal.x) <= this.p.PINCH; }

    // 0-1: how much the blades are in the puddles of the boats next to you. Their puddles lie on the line between you.
    get inPuddles() {
        const at = this.bladeAt;
        let sum = 0;
        for (const boat of this.neighbours) {
            let most = 0;
            for (const p of boat.puddles) {
                const age = this.time - p.time;
                if (age > 0 && age < this.p.PUDDLE.life && Math.abs(at - p.x) < this.p.PUDDLE.size) most = Math.max(most, 1 - age / this.p.PUDDLE.life);
            }
            sum += most / 2;         // one oar
        }
        return sum;
    }

    // returns the force on the blades
    drive(dt, spent) {
        const work = {};
        const s = this.stroke;
        // Only where the blades go in. During the stroke they sweep 2 m back, but a crab you have passed is safe.
        if (this.phaseTime <= this.bury) for (const a of this.animals) {
            if (a.hit || Math.abs(this.bladeAt - a.x) > this.p.PINCH || s.entry > a.x + this.p.PINCH) continue;
            a.hit = true; a.by = this.lane;          // it hangs on this oar now, so the other lane is rid of it
            this.catchCrab(a.line > this.lane ? 1 : -1);
            this.crab.animal = true;
            return 0;
        }
        if (this.handle > 0.999) {
            // the last bit to the body: the oars are still moving, so this is where you aim your release
            if (this.follow < this.finishTakes) {
                this.follow = Math.min(this.finishTakes, this.follow + dt);
                const hangs = Math.max(0, this.lean) * this.hung;
                const pull = this.p.FINISH_PULL * (1 + this.p.BREEZE.hold * Math.max(0, this.lean) * (1 - this.hung)) * this.strength('arms') * (1 - this.follow / this.finishTakes);
                spent.arms = pull * this.speed;
                s.stalled = (s.stalled || 0) + hangs * dt;
                return pull - this.p.BREEZE.stall * hangs * clamp(this.speed / 4, 0, 1);
            }
            // the stroke is over but the blades are still in: they brake, and soon you catch a crab
            s.dragged += dt;
            // blades left in the water pull the hull down
            if (s.dragged > this.p.RELEASE_FREE * this.late) this.rise *= Math.exp(-dt / this.p.RISE_STUCK);
            const risk = this.p.CRAB_RISK * (1 + this.p.WAVES.crab * this.chop) * this.crabFactor * Math.max(0, s.dragged - this.p.CRAB_FROM);
            if (this.speed > 1.5 && this.random() < risk * dt) { this.catchCrab(); return 0; }
            return -(4 + 90 * clamp((s.dragged - this.p.RELEASE_FREE * this.late) / 0.2, 0, 1)) * this.speed;
        }
        // at the start the blades are already buried
        s.depth = s.first ? 1 : clamp(this.phaseTime / this.bury, 0, 1);
        // where back and arms are when the push goes over to them
        if (this.legs > this.p.TURN.legs) s.turned.back ??= this.back;
        if (this.back > this.p.TURN.back) s.turned.arms ??= this.arms;
        if (this.pushing) {
            this.engage();
            if (this.phase !== 'drive') return 0;     // empty arms lost the oar
        }
        // nothing holds the legs yet: they go down without moving the boat
        if (s.depth < 1 && this.legs < 1) {
            const shot = this.p.SHOOT * ('legs' in s.pressed ? 0.28 : 0) * (1 - s.depth) * dt;
            this.legs = Math.min(1, this.legs + shot);
            s.lost += shot;
        }
        // legs first, the back opens halfway the leg drive, the arms finish it
        const moving = [];
        if (this.legs < 1) moving.push('legs');
        if (this.legs > this.p.JOIN && this.back < 1) moving.push('back');
        if (this.back > this.p.JOIN_ARMS && this.arms < 1) moving.push('arms');

        const travel = moving.reduce((sum, part) => sum + this.p.TRAVEL[part], 0);
        const lift = clamp(this.speed / this.p.LIFT_SPEED, 0, 1);
        const crouch = this.p.CROUCH[0] + (this.p.CROUCH[1] - this.p.CROUCH[0]) * lift;
        const against = Math.max(0, this.lean), behind = Math.max(0, -this.lean);
        const own = {}, boost = {};
        let force = 0, pressure = 0;
        for (const part of moving) {
            s.on[part] += ((this.held[part] ? s.pressed[part] : 0) - s.on[part]) * dt / 0.05;
            const extra = this.p.FOCUS[part] * smooth(this.fresh(part) / this.p.FOCUS_NEEDS);
            boost[part] = [1 + extra * s.on[part], 1 + extra, 1 + extra * s.on[part] * this.gain(part)];   // paid now, paid with perfect timing, delivered
            const effort = this.p.PRESSURE * boost[part][2];
            pressure += effort * this.p.TRAVEL[part] / travel;
            own[part] = this.p.FORCE * effort * this.p.STRENGTH[part] * this.strength(part) * this.p.TRAVEL[part] / travel;
            own[part] *= 1 - this.p.BREEZE.weak[part] * against;
            if (this.held[part]) own[part] *= 1 + this.p.SPRINT.power * s.burst + this.p.QUICK.power * s.quick;
            if (part === 'legs') own.legs *= crouch + (1 - crouch) * clamp(this.legs / this.p.CROUCH_TO, 0, 1);
            force += own[part];
        }
        this.load += (pressure - this.load) * dt / 0.12;

        // Far from square the blade pushes sideways. With water streaming past, it works as a wing and
        // still pulls the boat forward. In a slow boat only the middle of the arc does.
        const angle = (this.p.ANGLE[0] + (this.p.ANGLE[1] - this.p.ANGLE[0]) * this.handle) * Math.PI / 180;
        const forward = Math.cos(angle) + (1 - Math.cos(angle)) * this.p.LIFT * lift;
        const grip = (this.p.GRIP[0] + (this.p.GRIP[1] - this.p.GRIP[0]) * this.flow) * 
            (this.p.STILL_GRIP * Math.pow(Math.cos(angle), this.p.STILL_ANGLE) * (1 - lift) + lift);

        const missing = this.handle - s.start < s.miss, puddles = this.inPuddles;
        s.puddles = Math.max(s.puddles || 0, puddles);
        this.dirt += (puddles - this.dirt) * dt / 1.5;
        let blade = force * s.depth * (missing ? 0.15 : 1) * (1 - this.p.SPRINT.weak * s.weak) * this.p.GEAR * (1 - this.p.PUDDLE.loss * puddles);    // stirred water holds less
        // pushing harder than the water can hold tears the blades loose: more slip, less force
        const upper = Math.max(s.on.back, s.on.arms) * (moving.includes('legs') ? 1 - s.on.legs : 1);
        const holds = (this.p.HOLDS[0] + this.p.HOLDS[1] * this.speed) * (1 + this.p.BITE_HOLD * this.bite * upper) * (1 + this.p.SPRINT.holds * s.burst + this.p.QUICK.holds * s.quick);
        const excess = Math.max(0, blade / holds - 1);
        s.tearing = excess > 0.18;      // from here you see and feel it
        if (s.tearing) s.torn += dt;
        const slip = missing ? 1.2 : Math.sqrt(blade / grip) * (1 + 2.5 * excess);
        if (excess > 0) blade = holds * (1 - this.p.TEAR * clamp(excess * 2, 0, 1));
        const handleSpeed = this.p.GEAR * (this.speed * forward + slip) + 0.02;
        // first the extra reach, then the legs
        const step = handleSpeed * dt / this.p.LENGTH, first = Math.min(this.reach, step);
        this.reach -= first;
        for (const part of moving) {
            this[part] = Math.min(1, this[part] + (step - first) / travel);
            // back and arms have to catch the speed the legs gave away
            const strain = part === 'legs' ? s.depth : 1 + this.p.STRAIN * s.lost;
            work[part] = own[part] * strain * (missing ? 0.4 : 1) * handleSpeed;
            // a lifted hull, or a slow boat at a high rate, gives more for the same energy
            work[part] *= boost[part][0] / boost[part][2] * (1 + this.p.BREEZE.strain[part] * against) * (1 - (this.held[part] ? 0 : this.p.BREEZE.ease * behind));
            spent[part] = work[part] * (this.p.FLOW.effort[0] + (this.p.FLOW.effort[1] - this.p.FLOW.effort[0]) * this.flow) * (1 + (this.held[part] ? this.p.FOCUS_COST[part] * (part === 'legs' ? 1 - this.p.BREEZE.brace * against : 1) : 0));
            if (this.ten && this.held[part]) spent[part] = work[part] / boost[part][0];
            if (this.held[part]) spent[part] *= 1 + this.p.SPRINT.cost * s.burst + this.p.QUICK.cost * s.quick;
            s.work[part] += work[part] * dt;
        }
        s.pull += blade / this.p.GEAR * (step - first) / this.p.FORCE;    // force on the blades x length of the stroke
        s.useful += blade * forward * this.speed * dt;
        this.lift(dt);

        // too long against the wind with a tired back and arms: they can't keep up and the blades hang in the water
        const stall = against * this.hung * smooth((this.arms - 0.45) / 0.5);
        s.stalled = (s.stalled || 0) + stall * dt;
        return blade * forward - this.p.BREEZE.stall * stall * clamp(this.speed / 4, 0, 1);
    }

    // a long stroke with pressure that keeps building lifts the hull; every dip lets it sink back
    // how much of the extra strength of a focus reaches the boat
    gain(part) {
        if (part === 'legs') return 1;
        const [low, high] = this.p.LIFTED[part];
        return (1 - this.p.BREEZE.push[part] * Math.max(0, this.lean)) * (low + (high - low) * this.rise) * (1 + this.p.BITE * this.bite);
    }
    // 0-1: slow boat and high rate, the moment for back and arms
    get bite() {
        const along = (x, [a, b]) => clamp((x - a) / (b - a), 0, 1);
        return (1 - along(this.speed, this.p.BITE_SPEED)) * along(this.rate, this.p.BITE_RATE);
    }

    lift(dt) {
        const s = this.stroke;
        const load = Math.min(this.load, this.p.PRESSURE);      // easing off after a focus is no dip
        s.peak = Math.max(s.peak, load);
        s.dip = Math.max(s.dip, s.peak - load);
        const tired = 0.6 + 0.4 * PARTS.reduce((sum, part) => sum + this.strength(part), 0) / 3;     // tired rowers can't keep the hull up
        const length = clamp(this.handle - s.start - s.lost * this.p.TRAVEL.legs - s.miss - s.weak, 0, 1);
        let timing = this.p.RISE_BASE;
        for (const part in s.timed) timing += this.p.RISE_PART[part] * s.timed[part] * (1 - Math.min(1, 2 * s.lost));
        const wanted = clamp(Math.min(1, length * 1.15) * (1 + this.p.BREEZE.lift * Math.max(0, -this.lean) * Math.max(0, length)) * timing * load / this.p.PRESSURE * tired * (1 - this.p.DIP * Math.max(0, s.dip - 0.08)) * s.catchScore * (1 - this.p.WAVES.lift * this.chop), 0, 1.3);
        const time = wanted > this.rise ? this.p.RISE_UP : this.p.RISE_DOWN;
        this.rise = Math.min(1, this.rise + (wanted - this.rise) * dt / time);
        s.rise = Math.max(s.rise, this.rise);
    }

    // how fast you come forward after this stroke. The force counts, not the length, so a short hard stroke is a fast one
    setPace(s) {
        const {usual, force, speed, hard, fast, short, quick, follows, part: counts} = this.p.RUSH;
        const worked = PARTS.reduce((sum, part) => sum + s.work[part] * counts[part], 0) / Math.max(0.4, this.handle - s.start) / force /
            PARTS.reduce((sum, part) => sum + this.p.WORK[part] * counts[part], 0);
        const wanted = usual - hard * (worked - 1) - fast * Math.max(-1.5, this.speed - speed) - short * s.burst - quick * s.quick;
        this.pace = clamp(this.pace + (wanted - this.pace) * follows, this.p.PACE[0], this.p.PACE[1]);
    }

    // seconds the recovery takes; tired legs can't get you forward fast
    recoveryLength() {
        return Math.max(this.pace, this.p.PACE[0] + 0.45 * (1 - smooth(this.fresh('legs') / this.p.TIRED_FROM)));
    }

    recover(dt) {
        this.slide += dt / this.recoveryLength();
        if (this.slide >= 1) {
            this.slide = 1;
            this.waiting += dt;
            // sitting compressed a moment longer makes the first part of the stroke longer: that is all legs
            const most = this.p.BREEZE.reach * Math.max(0, this.lean);
            if (this.lean > 0) this.reach = Math.min(most, this.reach + this.p.BREEZE.reach / this.p.BREEZE.reachTime * dt);
        }
        // carried along by the wind: you come a little further forward
        if (this.lean < 0) this.reach = -this.p.BREEZE.reach * this.lean * smooth((this.slide - 0.85) / 0.15);
        // hands away, body over, then the slide, which arrives with a clear stop
        this.arms = this.from.arms * (1 - smooth(this.slide / 0.28));
        this.follow = this.from.follow * (1 - smooth(this.slide / 0.28));
        this.back = this.from.back * (1 - smooth((this.slide - 0.1) / 0.35));
        this.legs = this.from.legs * (1 - glide((this.slide - 0.25) / 0.75));
    }

    // Every part gets a steady supply. Using less than that refills it, using more empties it, both at an even pace.
    tire(dt, work) {
        const moving = this.p.MOVE_COST * Math.pow(this.rate / 34, 3) * this.slid * this.slid;   // moving yourself also costs, less over a short slide
        for (const part of PARTS) {
            const needed = work[part] + moving * this.p.MOVE[part] + (this.p.BREEZE.balance[part] || 0) * this.cross * clamp(this.speed / 3, 0, 1);
            this.power[part] += (needed - this.power[part]) * dt;     // evens out the single strokes
            const change = this.power[part] - this.p.SUPPLY[part];
            this.trend[part] += (change - this.trend[part]) * dt / 1.5;
            this.reserve[part] = clamp(this.reserve[part] - change * dt, 0, this.reserveMax * this.p.TANK[part]);
        }
    }
}

// A computer rower. It has the same body and the same two buttons as the player.
// error: seconds of timing noise. plan: list of [part of the race, stroke rate, what to push on: 'z' legs, 'x' back, 'c' arms, next to each other].
// opening: how far forward it comes for the first strokes, as part of the recovery.
class Crew {
    constructor(sculler, {error, plan, opening = [0.8, 0.8], openingFocus = ['', 'x', 'xc']}, random = Math.random) {
        this.s = sculler; this.error = error; this.plan = plan; this.random = random; this.blur = 0;       // blur: extra noise, when it can't see
        this.opening = opening; this.openingFocus = openingFocus;
        this.dares = 38 + 14 * random();          // s before the finish that a fresh rower starts the final sprint
        this.next();
    }
    noise() {
        const tired = 1 + (1 - this.s.freshness) * 0.6;
        return (this.random() + this.random() + this.random() - 1.5) * 2 * (this.error + this.blur) * tired;
    }
    next() {
        const s = this.s, done = s.distance / s.goal, p = s.p;
        let rate = 36;
        this.keys = '';
        for (const [from, wanted, keys] of this.plan) if (done >= from) { rate = wanted; this.keys = keys; }
        const wantedPace = 60 / rate - (s.strokes.length ? s.strokes[s.strokes.length - 1].time : 0.8);
        // the force sets the rhythm; a little early or late steers it
        this.catchAt = clamp(wantedPace - s.recoveryLength(), -0.03, 0.03) + this.noise();
        // everything out when the back and arms can make it to the line. In a short race that is right after the start
        const togo = (s.goal - s.distance) / Math.max(3, s.speed), able = (s.fresh('back') + s.fresh('arms')) / 2;
        if (togo < this.dares * able) this.keys = 'zxc';
        // the very last part: short strokes at a high rate
        const sprint = s.strokes.length > 5 && togo < this.dares * able * 0.7 && s.fresh('legs') > 0.25;
        if (s.tenReady) s.powerTen();
        if (s.ten || s.chase && !s.chase.over) this.keys = 'zx';
        this.keys = this.openingFocus[s.strokes.length] ?? this.keys;
        if (sprint) this.catchAt = this.noise() - 0.11;
        const short = this.opening[s.strokes.length - 1];
        if (short) this.catchAt = Math.min(0, -(1 - short) * s.recoveryLength() + this.noise());
        this.releaseAt = Math.min(0.16, this.noise() - 0.01);
        this.readWind();
        this.letGoAt = this.releaseAt + this.noise() * 0.8;     // the hands open with the release, more or less
        // waits for the blades with the legs, and feels when back and arms take over
        this.pushAt = {z: s.bury + 0.02 + this.noise(), x: p.TURN.legs + 0.03 + this.noise() * 2, c: p.TURN.back + 0.03 + this.noise() * 2}[this.keys[0]];
        this.pushed = false;
        this.sees = this.random() > this.error * 3;             // a crab ahead; a sloppy rower looks less well
    }
    // rows for the wind: the better the rower, the more so
    readWind() {
        const s = this.s, wise = clamp(1.1 - this.error * 7, 0.3, 1), lean = s.lean * wise;
        if (!s.water || s.strokes.length < this.opening.length + 1) return;
        this.catchAt += 0.08 * Math.max(0, lean);                        // longer at the front
        this.releaseAt -= lean > 0 ? 0.17 * lean * s.hung : 0;        // against the wind: holds on, until back and arms get stuck
        if (this.keys && lean > 0.25) this.keys = s.hung < 0.3 ? 'zx' : 'z';
    }
    // would a stroke from here put a blade on a crab?
    get crabThere() {
        const at = this.s.bladeAt, p = this.s.p;
        return this.s.animals.some(a => !a.hit && at > a.x - p.PINCH - 0.15 && at < a.x + p.PINCH + 0.1);
    }
    get swansThere() {
        const at = this.s.bladeAt, {reach} = this.s.p.SWANS;
        return this.s.families.some(f => !f.angry && Math.abs(at - f.x) < reach + 0.1);
    }
    step(dt) {
        const s = this.s, first = this.keys[0], last = this.keys[this.keys.length - 1];
        if (s.phase === 'ready') {
            // reaction to the green light
            if (this.reaction === undefined) this.reaction = 0.18 + Math.abs(this.noise());
            if ((this.reaction -= dt) <= 0) s.takeCatch();
        } else if (s.phase === 'crab') {
            if ((this.freeing = (this.freeing || 0) + dt) > 0.16) { this.freeing = 0; s.push(); s.unpush(); }
        } else if (s.phase === 'recovery') {
            if (s.pushing && (!s.wash || s.wash.age >= this.opensIn)) s.unpush();
            const error = s.waiting > 0 ? s.waiting : -(1 - s.slide) * s.recoveryLength();
            if (error >= this.catchAt && !(this.sees && (this.crabThere || this.swansThere))) s.takeCatch();
        } else {
            const error = s.past;
            const progress = {z: s.phaseTime, x: s.legs, c: s.back}[first];
            // knows when the arms are gone, though a sloppy rower judges that less well
            const armsGone = s.back > s.p.TURN.back - 0.05 && s.fresh('arms') < 0.15;
            const enough = armsGone || last === 'z' && s.legs > s.p.TURN.legs - 0.04 || last === 'x' && s.back > s.p.TURN.back - 0.04 || error >= this.letGoAt;
            if (s.pushing && enough) s.unpush();
            else if (first && !this.pushed && !enough && progress >= this.pushAt) { this.pushed = true; s.push(); }
            if (error >= this.releaseAt) { this.opensIn = this.letGoAt - this.releaseAt; s.release(); this.next(); }
        }
        s.step(dt);
        if (s.phase === 'crab' && !this.stuck) { s.unpush(); this.next(); }
        this.stuck = s.phase === 'crab';
    }
}

const api = {P, PARTS, Sculler, Crew, clamp, smooth};
if (typeof module !== 'undefined') module.exports = api; else root.Rowing = api;
})(typeof window === 'undefined' ? globalThis : window);
