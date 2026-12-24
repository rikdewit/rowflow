// Physics and physiology of one single scull. No drawing, no input: also runs in node.
// The rower does three things: takeCatch(), tap() for power during the drive, and release().
// Sources for the numbers are in docs/regatta-design.md.
(function(root) {

const PARTS = ['legs', 'back', 'arms'];

const P = {
    ROWER: 85, BOAT: 17,          // kg
    DRAG: 2.95,                   // N per (m/s)^2 on the hull
    GEAR: 0.36,                   // blade force / handle force
    LENGTH: 1.55,                 // m the handle travels in a full stroke
    FORCE: 640,                   // N on the handles when fresh, at power 1
    GRIP: [75, 175],              // how well the blades hold the water, without and with flow
    TRAVEL: {legs: 0.40, back: 0.33, arms: 0.27},    // part of the handle travel
    STRENGTH: {legs: 1.12, back: 0.90, arms: 0.78},
    WORK: {legs: 0.45, back: 0.32, arms: 0.23},      // part of the work: TRAVEL x STRENGTH
    ANGLE: [62, -42],             // degrees of the oar at the catch and at the finish
    LIFT_SPEED: 4.5,               // m/s where the blade works fully as a wing
    LIFT: 0.65,                   // how much of the lost angle that wing gives back
    STILL_GRIP: 0.25,             // grip in still water, as part of the grip at speed
    STILL_ANGLE: 2,               // how much worse that gets away from square
    CROUCH: [0.02, 0.75],         // leg strength when fully compressed: boat lying still, boat at speed
    CROUCH_TO: 0.9,               // part of the leg drive where that weakness is over
    HOLDS: [112, 50],             // N the water can hold on the blades: lying still, and extra per m/s
    TEAR: 0.7,                    // how much of that is lost when you push far beyond it
    BURY: 0.14,                   // s before the blades are fully in the water
    SHOOT: 10,                    // how fast the legs shoot away when they push before that
    STRAIN: 2,                    // extra cost for back and arms per lost part of the leg drive
    HOLD: 0.58,                   // power needed in the second half to keep the blade ahead of the water
    TRAIL: 45,                    // N per m/s that a blade without pressure brakes
    RISE_DRAG: 0.16,              // drag that disappears when the hull is lifted fully
    RISE_UP: 0.25, RISE_DOWN: 1.3,  // s to lift, s to settle again
    RISE_STUCK: 0.18,             // s to settle when the blades stay in after the stroke is done
    DIP: 2.5,                     // how much a drop in pressure costs the lift
    FIRST_TAP: 0.65,              // power added by the first tap of a stroke: the leg drive
    TAP: 0.33,                    // power added by every next tap
    TAP_FADE: 0.5,                // s in which power fades to a third during the drive
    REST_FADE: 0.6,               // same, during the recovery
    MAX_POWER: 1.15,
    HARD_FROM: 0.8,               // power where muscles start to work less economically
    HARD_COST: {legs: 0.7, back: 0.8, arms: 1.0},    // how fast that gets worse
    BURST_FROM: 0.75,             // power where back and arms start to give extra
    BURST_NEEDS: 0.4,             // part of the reserve that takes; below it the burst fades away
    BURST: {legs: 0, back: 2.0, arms: 2.8},          // extra strength per power above that: fast tapping
    IDLE: 0.3,                    // force without any tapping
    ENGINE: {legs: 0.42, back: 0.33, arms: 0.25},    // each part's share of what you can hold forever
    TANK: {legs: 0.50, back: 0.29, arms: 0.21},      // each part's share of the reserve
    REFILL: {legs: 0.5, back: 7, arms: 9},          // how fast an empty part refills when it works below that
    MOVE: {legs: 0.88, back: 0.12, arms: 0},        // who pays for moving the body up and down the slide
    MOVE_COST: 80,                // W for that at rate 34; it grows with the cube of the rate
    SLIDE: {legs: 0.55, back: 0.20, arms: 0.02},     // m the rower's mass moves
    CRITICAL: 405,                // W that can be held "forever"
    RESERVE: {500: 9000, 1000: 14000, 2000: 21000},  // J that can be spent above that
    TIRED_FROM: 0.45,             // part of the reserve where strength starts to drop
    EMPTY: 0.52,                  // strength that is left with nothing in reserve
    CATCH_FREE: 0.04,             // s of catch error that costs nothing
    CATCH_MISS: 0.45,             // part of the stroke lost with a catch 0.25 s off
    RELEASE_FREE: 0.07,           // s the blades may stay in after the stroke is done
    CRAB_FROM: 0.12,              // s after the end of the stroke where the water can grab the blade
    CRAB_RISK: 22,                // how fast that risk grows with every moment longer
    CRAB_TIRED: 1.5,              // extra risk with empty arms: they hold the oars
    CRAB_ARMS: 3,                 // extra risk when the arms are more tired than legs and back
    CRAB_SLOW: 3.2,               // s to get the oar back without tapping
    CRAB_TAP: 0.09,               // part of that done by one tap
    CRAB_BRAKE: 38,               // N per m/s while the blade is stuck
    ADAPT: 0.6,                   // how fast the slide follows your rhythm
    PACE: [0.62, 2.2]             // s, fastest and slowest recovery
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const glide = x => 0.5 * smooth(x) + 0.5 * clamp(x, 0, 1);
const timingScore = (error, free) => Math.exp(-Math.pow(Math.max(0, Math.abs(error) - free) / 0.11, 2));

class Sculler {
    constructor(distance, random = Math.random) {
        this.random = random;
        this.goal = distance;
        this.reserveMax = P.RESERVE[distance];
        this.reserve = {};        // J left per part of the body
        this.trend = {legs: 0, back: 0, arms: 0};   // W leaving the reserve over the last strokes, negative = recovering
        this.power = {};          // W per part, smoothed
        for (const part of PARTS) {
            this.reserve[part] = this.reserveMax * P.TANK[part];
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
        this.pace = 0.85;         // s the recovery takes, learned from your rhythm
        this.rate = 0;            // strokes per minute
        this.lastCatch = null;
        this.flow = 0.5;          // average quality of the last strokes
        this.push = 0;            // power asked for by tapping, 1 = full pressure
        this.load = 0;            // the same, without the ripple of the taps
        this.rise = 0;            // how far the hull is lifted out of the water, 0-1
        this.lastTap = null;
        this.tapGap = null;       // s between the last two taps
        this.crab = null;         // while an oar is stuck: {side, freed 0-1, age}
        this.crabs = 0;
        this.strokes = [];        // report per stroke
    }

    get handle() {
        return this.legs * P.TRAVEL.legs + this.back * P.TRAVEL.back + this.arms * P.TRAVEL.arms;
    }
    fresh(part) { return this.reserve[part] / (this.reserveMax * P.TANK[part]); }
    get freshness() { return PARTS.reduce((sum, part) => sum + this.reserve[part], 0) / this.reserveMax; }
    strength(part) { return P.EMPTY + (1 - P.EMPTY) * smooth(this.fresh(part) / P.TIRED_FROM); }

    // how much more likely a crab is; what counts most is arms that are worse off than the rest
    get crabFactor() {
        const arms = this.fresh('arms'), rest = (this.fresh('legs') + this.fresh('back')) / 2;
        return 1 + P.CRAB_TIRED * (1 - arms) + P.CRAB_ARMS * Math.max(0, rest - arms);
    }

    // blades in
    takeCatch() {
        if (this.phase === 'drive' || this.phase === 'crab') return false;
        if (this.phase === 'recovery' && this.slide < 0.45) return false;
        const s = this.stroke = {start: this.handle, first: this.phase === 'ready', dragged: 0, catchError: 0,
            taps: 0, even: [], work: {legs: 0, back: 0, arms: 0}, useful: 0,
            depth: 0, lost: 0, peak: 0, dip: 0, trail: 0, rise: 0, firstTap: null, torn: 0, tearing: false};
        if (this.phase === 'recovery') {
            // seconds: negative is early, positive is late
            s.catchError = this.waiting > 0 ? this.waiting : -(1 - this.slide) * this.recoveryLength();
            s.recovery = this.phaseTime;
            this.rate = 60 / (this.time - this.lastCatch);
            this.pace = clamp(this.pace + (this.phaseTime - this.pace) * P.ADAPT, P.PACE[0], P.PACE[1]);
        }
        // the water a blade misses is boat speed x time, so in a slow boat a hasty catch is free
        const missed = s.catchError * clamp(this.speed / 4.5, 0, 1);
        s.miss = clamp((Math.abs(missed) - P.CATCH_FREE) / 0.21, 0, 1) * P.CATCH_MISS;
        s.catchScore = timingScore(missed, P.CATCH_FREE);
        this.lastTap = null;
        this.lastCatch = this.time;
        this.phase = 'drive';
        this.phaseTime = 0;
        return true;
    }

    // one tap of the power key. The tempo of the taps sets the power, an even tempo keeps the force smooth.
    tap() {
        if (this.phase === 'crab') { this.crab.freed += P.CRAB_TAP; return true; }
        if (this.phase !== 'drive') return false;
        this.push = Math.min(P.MAX_POWER, this.push + (this.stroke.taps ? P.TAP : P.FIRST_TAP));
        this.stroke.taps++;
        if (this.stroke.firstTap === null) this.stroke.firstTap = this.phaseTime;
        if (this.lastTap !== null) {
            const gap = this.time - this.lastTap;
            if (this.tapGap !== null) {
                const change = Math.abs(Math.log(gap / this.tapGap));
                this.stroke.even.push(Math.exp(-Math.pow(Math.max(0, change - 0.12) / 0.35, 2)));
            }
            this.tapGap = gap;
        }
        this.lastTap = this.time;
        return true;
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
        s.releaseError = s.dragged > 0 ? s.dragged : -(1 - this.handle) * s.time / Math.max(s.length, 0.05);
        s.releaseScore = timingScore(s.releaseError * clamp(this.speed / 4.5, 0, 1), P.RELEASE_FREE);
        s.tapScore = s.even.length ? s.even.reduce((a, b) => a + b, 0) / s.even.length : 0.5;
        // pushing before the blade was in
        s.pushScore = Math.exp(-Math.pow(s.lost / 0.2, 2));
        s.quality = Math.cbrt(s.catchScore * s.releaseScore * s.pushScore) * (0.7 + 0.3 * s.tapScore);
        this.flow += (s.quality - this.flow) * 0.22;
        this.strokes.push(s);
        this.from = {legs: this.legs, back: this.back, arms: this.arms};
        this.phase = 'recovery';
        this.phaseTime = 0;
        this.slide = 0;
        this.waiting = 0;
        return true;
    }

    // the water grabs one blade and throws the handle past the rower
    catchCrab() {
        this.release();
        this.phase = 'crab';
        this.crab = {side: this.random() < 0.5 ? -1 : 1, freed: 0, age: 0};
        this.crabs++;
        this.flow *= 0.3;
        this.rise = 0;
        this.push = 0;
    }

    // returns the brake; the oar has to come back over before the rower can go forward again
    freeOar(dt) {
        const c = this.crab;
        c.age += dt;
        c.freed += dt / P.CRAB_SLOW;
        if (c.freed >= 1) {
            this.crab = null;
            this.phase = 'recovery';
            this.phaseTime = 0;
            return 0;
        }
        return -P.CRAB_BRAKE * (1 - c.freed) * this.speed;
    }

    step(dt) {
        this.time += dt;
        this.phaseTime += dt;
        const before = this.massPosition();
        const work = {legs: 0, back: 0, arms: 0};
        let blade = 0;

        this.push *= Math.exp(-dt / (this.phase === 'drive' ? P.TAP_FADE : this.phase === 'recovery' ? P.REST_FADE : 1e9));
        this.load += (this.push - this.load) * dt / 0.12;
        if (this.phase === 'drive') blade = this.drive(dt, work);
        else this.rise *= Math.exp(-dt / P.RISE_DOWN);
        if (this.phase === 'crab') blade = this.freeOar(dt);
        if (this.phase === 'recovery') this.recover(dt);

        // the hull is pushed back when the rower moves to the bow, and runs on during the recovery
        const total = P.ROWER + P.BOAT;
        this.hull = this.speed - P.ROWER / total * (this.massPosition() - before) / dt;
        const drag = P.DRAG * (1 - P.RISE_DRAG * this.rise) * this.hull * Math.abs(this.hull);
        this.speed = Math.max(0, this.speed + (blade - drag) / total * dt);
        this.distance += this.hull * dt;

        this.tire(dt, work);
        if (this.finishTime === null && this.distance >= this.goal) this.finishTime = this.time;
    }

    massPosition() {
        return this.legs * P.SLIDE.legs + this.back * P.SLIDE.back + this.arms * P.SLIDE.arms;
    }

    // returns the force on the blades
    drive(dt, spent) {
        const work = {};
        const s = this.stroke;
        if (this.handle > 0.999) {
            // the stroke is over but the blades are still in: they brake, and soon you catch a crab
            s.dragged += dt;
            // blades left in the water pull the hull down
            if (s.dragged > P.RELEASE_FREE) this.rise *= Math.exp(-dt / P.RISE_STUCK);
            const risk = P.CRAB_RISK * this.crabFactor * Math.max(0, s.dragged - P.CRAB_FROM);
            if (this.speed > 1.5 && this.random() < risk * dt) { this.catchCrab(); return 0; }
            return -(4 + 90 * clamp((s.dragged - P.RELEASE_FREE) / 0.25, 0, 1)) * this.speed;
        }
        // at the start the blades are already buried, and nothing moves until the first push
        if (s.first && s.taps === 0) { s.depth = 1; return 0; }
        s.depth = s.first ? 1 : clamp(this.phaseTime / P.BURY, 0, 1);
        // nothing holds the legs yet: they go down without moving the boat
        if (s.depth < 1 && this.legs < 1) {
            const shot = P.SHOOT * Math.max(0, this.push - 0.25) * (1 - s.depth) * dt;
            this.legs = Math.min(1, this.legs + shot);
            s.lost += shot;
        }
        // legs first, the back opens when the legs are nearly down, the arms finish it
        const moving = [];
        if (this.legs < 1) moving.push('legs');
        if (this.legs > 0.72 && this.back < 1) moving.push('back');
        if (this.back > 0.72 && this.arms < 1) moving.push('arms');

        const travel = moving.reduce((sum, part) => sum + P.TRAVEL[part], 0);
        const asked = P.IDLE + (1 - P.IDLE) * this.push;
        const lift = clamp(this.speed / P.LIFT_SPEED, 0, 1);
        const crouch = P.CROUCH[0] + (P.CROUCH[1] - P.CROUCH[0]) * lift;
        const own = {};
        let force = 0;
        for (const part of moving) {
            own[part] = P.FORCE * asked * P.STRENGTH[part] * this.strength(part) * P.TRAVEL[part] / travel
                * (1 + P.BURST[part] * smooth(this.fresh(part) / P.BURST_NEEDS) * Math.max(0, this.push - P.BURST_FROM));
            if (part === 'legs') own.legs *= crouch + (1 - crouch) * clamp(this.legs / P.CROUCH_TO, 0, 1);
            force += own[part];
        }

        // Far from square the blade pushes sideways. With water streaming past, it works as a wing and
        // still pulls the boat forward. In a slow boat only the middle of the arc does.
        const angle = (P.ANGLE[0] + (P.ANGLE[1] - P.ANGLE[0]) * this.handle) * Math.PI / 180;
        const forward = Math.cos(angle) + (1 - Math.cos(angle)) * P.LIFT * lift;
        const grip = (P.GRIP[0] + (P.GRIP[1] - P.GRIP[0]) * this.flow) * 
            (P.STILL_GRIP * Math.pow(Math.cos(angle), P.STILL_ANGLE) * (1 - lift) + lift);

        const missing = this.handle - s.start < s.miss;
        let blade = force * s.depth * (missing ? 0.15 : 1) * P.GEAR;
        // pushing harder than the water can hold tears the blades loose: more slip, less force
        const holds = P.HOLDS[0] + P.HOLDS[1] * this.speed;
        const excess = Math.max(0, blade / holds - 1);
        s.tearing = excess > 0.18;      // from here you see and feel it
        if (s.tearing) s.torn += dt;
        const slip = missing ? 1.2 : Math.sqrt(blade / grip) * (1 + 2.5 * excess);
        if (excess > 0) blade = holds * (1 - P.TEAR * clamp(excess * 2, 0, 1));
        const handleSpeed = P.GEAR * (this.speed * forward + slip) + 0.02;
        for (const part of moving) {
            this[part] = Math.min(1, this[part] + handleSpeed * dt / (P.LENGTH * travel));
            // back and arms have to catch the speed the legs gave away
            const strain = part === 'legs' ? s.depth : 1 + P.STRAIN * s.lost;
            work[part] = own[part] * strain * (missing ? 0.4 : 1) * handleSpeed;
            spent[part] = work[part] * (1 + P.HARD_COST[part] * Math.max(0, this.push - P.HARD_FROM));
            s.work[part] += work[part] * dt;
        }
        s.useful += blade * forward * this.speed * dt;
        this.lift(dt);

        // letting go of the pressure before the release: the water overtakes the blade
        const slack = this.handle > 0.5 ? Math.max(0, 1 - this.load / P.HOLD) : 0;
        s.trail += slack * dt;
        return blade * forward - P.TRAIL * slack * this.speed;
    }

    // a long stroke with pressure that keeps building lifts the hull; every dip lets it sink back
    lift(dt) {
        const s = this.stroke;
        s.peak = Math.max(s.peak, this.load);
        s.dip = Math.max(s.dip, s.peak - this.load);
        const length = clamp(this.handle - s.start - s.lost * P.TRAVEL.legs - s.miss, 0, 1);
        const wanted = clamp(length * 1.15 * this.load * (1 - P.DIP * Math.max(0, s.dip - 0.08)) * s.catchScore, 0, 1);
        const time = wanted > this.rise ? P.RISE_UP : P.RISE_DOWN;
        this.rise += (wanted - this.rise) * dt / time;
        s.rise = Math.max(s.rise, this.rise);
    }

    // seconds the recovery takes; tired legs can't get you forward fast
    recoveryLength() {
        return Math.max(this.pace, P.PACE[0] + 0.45 * (1 - smooth(this.fresh('legs') / P.TIRED_FROM)));
    }

    recover(dt) {
        this.slide += dt / this.recoveryLength();
        if (this.slide >= 1) {
            this.slide = 1;
            this.waiting += dt;
        }
        // hands away, body over, then the slide, which arrives with a clear stop
        this.arms = this.from.arms * (1 - smooth(this.slide / 0.28));
        this.back = this.from.back * (1 - smooth((this.slide - 0.1) / 0.35));
        this.legs = this.from.legs * (1 - glide((this.slide - 0.25) / 0.75));
    }

    // Work above what you can hold comes out of the reserve, work below refills it: fast when it is
    // nearly empty, slowly when it is nearly full. Back and arms empty fast and refill fast.
    tire(dt, work) {
        const moving = P.MOVE_COST * Math.pow(this.rate / 34, 3);   // moving yourself also costs
        for (const part of PARTS) {
            const needed = work[part] + moving * P.MOVE[part];
            this.power[part] += (needed - this.power[part]) * dt / 4;
            const over = this.power[part] - P.CRITICAL * P.ENGINE[part];
            const change = over > 0 ? over : over * P.REFILL[part] * (1.3 - this.fresh(part));
            this.trend[part] += (change - this.trend[part]) * dt / 1.5;
            this.reserve[part] = clamp(this.reserve[part] - change * dt, 0, this.reserveMax * P.TANK[part]);
        }
    }
}

// A computer rower. It has the same body and the same two actions as the player.
// error: seconds of timing noise. plan: list of [part of the race, stroke rate, taps per second,
// and optionally the taps per second from where the back takes over].
// opening: how far forward it comes for the first strokes, as part of the recovery.
class Crew {
    constructor(sculler, {error, plan, opening = [0.8, 0.8], openingTempo = [3.5, 5, 6]}, random = Math.random) {
        this.s = sculler; this.error = error; this.plan = plan; this.random = random;
        this.opening = opening; this.openingTempo = openingTempo;
        this.next();
    }
    noise() {
        const tired = 1 + (1 - this.s.freshness) * 0.6;
        return (this.random() + this.random() + this.random() - 1.5) * 2 * this.error * tired;
    }
    next() {
        const s = this.s, done = s.distance / s.goal;
        let rate = 36;
        this.tempo = 5;
        for (const [from, wanted, tempo, late] of this.plan) {
            if (done >= from) { rate = wanted; this.tempo = tempo; this.late = late || tempo; }
        }
        const wantedPace = 60 / rate - (s.strokes.length ? s.strokes[s.strokes.length - 1].time : 0.8);
        // steers the rhythm by catching a little early or late
        this.catchAt = clamp(wantedPace - s.recoveryLength(), -0.07, 0.07) + this.noise();
        const start = this.openingTempo[s.strokes.length];
        if (start) this.tempo = this.late = start;
        const short = this.opening[s.strokes.length - 1];
        if (short) this.catchAt = Math.min(0, -(1 - short) * s.recoveryLength() + this.noise());
        this.releaseAt = Math.min(0.18, 0.03 + this.noise());   // feels the blade drag and lets go
        this.tapAt = P.BURY + 0.02 + this.noise();   // waits for the blades, then pushes
    }
    step(dt) {
        const s = this.s;
        if (s.phase === 'ready') {
            s.takeCatch();
            this.tapAt = 0.18 + Math.abs(this.noise());   // reaction to the green light
        } else if (s.phase === 'crab') {
            if ((this.freeing = (this.freeing || 0) + dt) > 0.16) { this.freeing = 0; s.tap(); }
        } else if (s.phase === 'recovery') {
            const error = s.waiting > 0 ? s.waiting : -(1 - s.slide) * s.recoveryLength();
            if (error >= this.catchAt) s.takeCatch();
        } else {
            const error = s.stroke.dragged > 0 ? s.stroke.dragged : -(1 - s.handle) * 0.75;
            if (s.phaseTime >= this.tapAt) {
                s.tap();
                this.tapAt = s.phaseTime + Math.max(0.09, 1 / (s.legs > 0.72 ? this.late : this.tempo) + this.noise() * 0.5);
            }
            if (error >= this.releaseAt) { s.release(); this.next(); }
        }
        s.step(dt);
        if (s.phase === 'crab' && !this.stuck) this.next();
        this.stuck = s.phase === 'crab';
    }
}

const api = {P, PARTS, Sculler, Crew, clamp, smooth};
if (typeof module !== 'undefined') module.exports = api; else root.Rowing = api;
})(typeof window === 'undefined' ? globalThis : window);
