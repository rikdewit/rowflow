// Physics and physiology of one single scull. No drawing, no input: also runs in node.
// The rower does two things only: takeCatch() and release(). The rest follows from the timing.
// Sources for the numbers are in docs/regatta-design.md.
(function(root) {

const PARTS = ['legs', 'back', 'arms'];

const P = {
    ROWER: 85, BOAT: 17,          // kg
    DRAG: 2.95,                   // N per (m/s)^2 on the hull
    GEAR: 0.36,                   // blade force / handle force
    LENGTH: 1.55,                 // m the handle travels in a full stroke
    FORCE: 520,                   // N on the handles when fresh
    GRIP: [75, 175],              // how well the blades hold the water, without and with flow
    TRAVEL: {legs: 0.40, back: 0.33, arms: 0.27},    // part of the handle travel
    STRENGTH: {legs: 1.12, back: 0.97, arms: 0.85},
    WORK: {legs: 0.45, back: 0.32, arms: 0.23},      // part of the work: TRAVEL x STRENGTH
    SLIDE: {legs: 0.55, back: 0.20, arms: 0.02},     // m the rower's mass moves
    CRITICAL: 385,                // W that can be held "forever"
    RESERVE: {500: 9000, 1000: 14000, 2000: 21000},  // J that can be spent above that
    TIRED_FROM: 0.45,             // part of the reserve where strength starts to drop
    EMPTY: 0.52,                  // strength that is left with nothing in reserve
    CATCH_FREE: 0.04,             // s of catch error that costs nothing
    CATCH_MISS: 0.45,             // part of the stroke lost with a catch 0.25 s off
    RELEASE_FREE: 0.07,           // s the blades may stay in after the stroke is done
    ADAPT: 0.6,                   // how fast the slide follows your rhythm
    PACE: [0.62, 2.2]             // s, fastest and slowest recovery
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const timingScore = (error, free) => Math.exp(-Math.pow(Math.max(0, Math.abs(error) - free) / 0.11, 2));

class Sculler {
    constructor(distance) {
        this.goal = distance;
        this.reserveMax = P.RESERVE[distance];
        this.reserve = {};        // J left per part of the body
        this.power = {};          // W per part, smoothed
        for (const part of PARTS) {
            this.reserve[part] = this.reserveMax * P.WORK[part];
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
        this.strokes = [];        // report per stroke
    }

    get handle() {
        return this.legs * P.TRAVEL.legs + this.back * P.TRAVEL.back + this.arms * P.TRAVEL.arms;
    }
    fresh(part) { return this.reserve[part] / (this.reserveMax * P.WORK[part]); }
    get freshness() { return PARTS.reduce((sum, part) => sum + this.reserve[part], 0) / this.reserveMax; }
    strength(part) { return P.EMPTY + (1 - P.EMPTY) * smooth(this.fresh(part) / P.TIRED_FROM); }

    // blades in
    takeCatch() {
        if (this.phase === 'drive') return false;
        if (this.phase === 'recovery' && this.slide < 0.6) return false;
        const s = this.stroke = {start: this.handle, first: this.phase === 'ready', dragged: 0, catchError: 0};
        if (this.phase === 'recovery') {
            // seconds: negative is early, positive is late
            s.catchError = this.waiting > 0 ? this.waiting : -(1 - this.slide) * this.recoveryLength();
            s.recovery = this.phaseTime;
            this.rate = 60 / (this.time - this.lastCatch);
            this.pace = clamp(this.pace + (this.phaseTime - this.pace) * P.ADAPT, P.PACE[0], P.PACE[1]);
        }
        // a blade that misses the catch travels through air and foam before it grips
        s.miss = clamp((Math.abs(s.catchError) - P.CATCH_FREE) / 0.21, 0, 1) * P.CATCH_MISS;
        s.catchScore = timingScore(s.catchError, P.CATCH_FREE);
        this.lastCatch = this.time;
        this.phase = 'drive';
        this.phaseTime = 0;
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
        s.releaseScore = timingScore(s.releaseError, P.RELEASE_FREE);
        s.quality = Math.sqrt(s.catchScore * s.releaseScore);
        this.flow += (s.quality - this.flow) * 0.22;
        this.strokes.push(s);
        this.from = {legs: this.legs, back: this.back, arms: this.arms};
        this.phase = 'recovery';
        this.phaseTime = 0;
        this.slide = 0;
        this.waiting = 0;
        return true;
    }

    step(dt) {
        this.time += dt;
        this.phaseTime += dt;
        const before = this.massPosition();
        const work = {legs: 0, back: 0, arms: 0};
        let blade = 0;

        if (this.phase === 'drive') blade = this.drive(dt, work);
        if (this.phase === 'recovery') this.recover(dt);

        // the hull is pushed back when the rower moves to the bow, and runs on during the recovery
        const total = P.ROWER + P.BOAT;
        this.hull = this.speed - P.ROWER / total * (this.massPosition() - before) / dt;
        const drag = P.DRAG * this.hull * Math.abs(this.hull);
        this.speed = Math.max(0, this.speed + (blade - drag) / total * dt);
        this.distance += this.hull * dt;

        this.tire(dt, work);
        if (this.finishTime === null && this.distance >= this.goal) this.finishTime = this.time;
    }

    massPosition() {
        return this.legs * P.SLIDE.legs + this.back * P.SLIDE.back + this.arms * P.SLIDE.arms;
    }

    // returns the force on the blades
    drive(dt, work) {
        const s = this.stroke;
        if (this.handle > 0.999) {
            // the stroke is over but the blades are still in: they brake, and soon you catch a crab
            s.dragged += dt;
            return -(4 + 90 * clamp((s.dragged - P.RELEASE_FREE) / 0.25, 0, 1)) * this.speed;
        }
        // legs first, the back opens when the legs are nearly down, the arms finish it
        const moving = [];
        if (this.legs < 1) moving.push('legs');
        if (this.legs > 0.72 && this.back < 1) moving.push('back');
        if (this.back > 0.72 && this.arms < 1) moving.push('arms');

        const travel = moving.reduce((sum, part) => sum + P.TRAVEL[part], 0);
        const missing = this.handle - s.start < s.miss;
        let force = 0;
        for (const part of moving) {
            force += P.FORCE * P.STRENGTH[part] * this.strength(part) * P.TRAVEL[part] / travel;
        }
        const effective = force * (missing ? 0.15 : 1);
        const grip = P.GRIP[0] + (P.GRIP[1] - P.GRIP[0]) * this.flow;
        const slip = missing ? 1.2 : Math.sqrt(effective * P.GEAR / grip);
        const handleSpeed = P.GEAR * (this.speed + slip) + 0.02;
        for (const part of moving) {
            this[part] = Math.min(1, this[part] + handleSpeed * dt / (P.LENGTH * travel));
            const own = P.FORCE * P.STRENGTH[part] * this.strength(part) * P.TRAVEL[part] / travel;
            work[part] = own * (missing ? 0.4 : 1) * handleSpeed;
        }
        return effective * P.GEAR;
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
        // hands away, body over, then the slide
        this.arms = this.from.arms * (1 - smooth(this.slide / 0.28));
        this.back = this.from.back * (1 - smooth((this.slide - 0.1) / 0.35));
        this.legs = this.from.legs * (1 - smooth((this.slide - 0.25) / 0.75));
    }

    // work above what you can hold comes out of the reserve, work below refills it slower
    tire(dt, work) {
        const moving = 38 * Math.pow(this.rate / 34, 3);   // moving yourself also costs
        for (const part of PARTS) {
            const needed = work[part] + moving * P.WORK[part];
            this.power[part] += (needed - this.power[part]) * dt / 4;
            const over = this.power[part] - P.CRITICAL * P.WORK[part];
            this.reserve[part] = clamp(this.reserve[part] - (over > 0 ? over : over * 0.5) * dt,
                0, this.reserveMax * P.WORK[part]);
        }
    }
}

// A computer rower. It has the same body and the same two actions as the player.
// error: seconds of timing noise. plan: list of [part of the race, stroke rate].
class Crew {
    constructor(sculler, {error, plan}, random = Math.random) {
        this.s = sculler; this.error = error; this.plan = plan; this.random = random;
        this.next();
    }
    noise() {
        const tired = 1 + (1 - this.s.freshness) * 0.6;
        return (this.random() + this.random() + this.random() - 1.5) * 2 * this.error * tired;
    }
    next() {
        const s = this.s, done = s.distance / s.goal;
        let rate = this.plan[0][1];
        for (const [from, wanted] of this.plan) if (done >= from) rate = wanted;
        const wantedPace = 60 / rate - (s.strokes.length ? s.strokes[s.strokes.length - 1].time : 0.8);
        // steers the rhythm by catching a little early or late
        this.catchAt = clamp(wantedPace - s.recoveryLength(), -0.07, 0.07) + this.noise();
        this.releaseAt = 0.03 + this.noise();
    }
    step(dt) {
        const s = this.s;
        if (s.phase === 'ready') {
            if (s.time > Math.abs(this.catchAt)) s.takeCatch();
        } else if (s.phase === 'recovery') {
            const error = s.waiting > 0 ? s.waiting : -(1 - s.slide) * s.recoveryLength();
            if (error >= this.catchAt) s.takeCatch();
        } else {
            const error = s.stroke.dragged > 0 ? s.stroke.dragged : -(1 - s.handle) * 0.75;
            if (error >= this.releaseAt) { s.release(); this.next(); }
        }
        s.step(dt);
    }
}

const api = {P, PARTS, Sculler, Crew, clamp, smooth};
if (typeof module !== 'undefined') module.exports = api; else root.Rowing = api;
})(typeof window === 'undefined' ? globalThis : window);
