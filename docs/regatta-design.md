# Regatta: how real rowing became a game with a few keys

Play it at `/regatta/`. Hold space: blades in (catch and drive). Let go: blades out (release).
Hold Z, X and C as well: extra power from legs, back or arms. Everything else follows from that. `sim.js` holds the model, `view.js` the picture, `game.js` the race.

The research figures come from abstracts and search summaries of the papers below; the full papers
have not been read. Numbers marked *tuned* were chosen for play, not taken from a source.

## What matters in a race, and where it is in the game

| Real rowing | Finding | In the game |
|---|---|---|
| Catch | "Catch slip" is the arc travelled before the blade grips: about 8° (men) and 10° (women) in single sculls | More than 40 ms early or late, part of the stroke finds no water (*tuned*) |
| Release | "Finish slip" is about 14° (men) and 18° (women) | Early: the stroke is short and the arms do nothing. Late: the blades brake, then you catch a crab |
| Blade slip | The largest loss, about 18% of the power | Clean strokes build flow, and flow makes the blades slip less |
| Hull speed changes | Costs about 5-6% | The rower's mass moves on the hull, so rushing forward really makes the hull surge and drag |
| Drag | Power rises with about the cube of speed | Same, so sprinting is expensive |
| Legs, back, arms | About 45 / 32 / 23% of the power (Kleshnev); another study gives 39 / 49 / 11 | Each has its own strength and its own fatigue |
| Endurance and sprint | Most energy is aerobic (estimates 67-86%); a limited reserve is spent above critical power | Three reserves drain above a sustainable power and refill slowly below it |
| Stroke rate | Single sculls start at about 38-42 and settle at 32-36 | It follows your power: hard strokes and a fast boat bring you forward faster |
| Pacing | Fast-slow-slow-fast is usual; medal winners row more evenly | Even or slightly fast start wins; going all out from the start costs about 3 s over 500 m |
| Course | Six lanes, buoys about every 10 m, a different colour in the first 100 m, red in the last 250 m | Same, with narrower lanes so that all boats fit |

## Mechanics and the numbers to tweak

All numbers are in `P` at the top of `sim.js`.

- **Drive order.** Legs first; the back joins at 72% of the leg drive, the arms at 72% of the back swing.
  `TRAVEL` is each part's share of the stroke length, `STRENGTH` its force.
- **Pressure and focus.** Holding space rows with normal pressure (`PRESSURE`). Z, X and C put the focus of that stroke on
  legs, back or arms: more strength (`FOCUS`), more energy (`FOCUS_COST`), as long as that part has something in reserve
  (`FOCUS_NEEDS`). It works best from the moment the part starts to move. Pressed earlier it hardly helps but costs the
  same (`FOCUS_EARLY`). It lasts while the key is held, once per part per stroke. In a normal stroke the back joins after about 0.28 s, the arms after 0.55 s.
- **Fatigue.** Each part has its own reserve (`RESERVE` x `TANK`) and gets a steady `SUPPLY` of energy. What it uses
  comes off that. The reserve is the same for every distance, so
  you tire and recover at the same speed in a 250 m sprint and in a full race. The distance only changes the plan. (It used to
  be smaller for a short race: after 10 s of pushing the arms had 37% left over 500 m and 74% over 2000 m.) A lower rate recovers
  faster, and at rate 40 even resting parts get tired.
  Below `TIRED_FROM` a part gets weaker, down to `EMPTY`.
- **What a stroke does.** Legs, back, arms and flow have a yellow piece on their bar and an arrow at the name (`change` in `game.js`). It compares with the moment just
  before the last catch: arrow down and the piece behind the bar is what you lose, arrow up and the end of the bar is what you gain. A stroke moves only a few percent,
  so small changes are drawn five times as big, up to 15% of the bar; bigger ones at their real size.
- **Flow** (`FLOW`). Every clean stroke adds 17% of what is missing, up to 80%. Strokes with a well-timed push add up to
  2.2 times as much and go on to 100%. What you have stays until a miss. A tiny miss is free (0.04 s
  beyond the free margin); from there the loss grows evenly to 85% at 0.24 s. In full flow a catch 0.10 s early leaves 93%,
  0.15 s 74%, 0.20 s 56%, 0.25 s 34%, a release 0.20 s late 56%, and a crab 5%. This sits between a first version that broke
  too easily and a second one where misses hardly mattered. Back to about 90% after a crab: 7 pushed strokes.
  Flow sets the grip of the blades (`GRIP`) and the energy a stroke costs (8% more without, 16% less in full flow).
  Full flow against none: about 3 s over 500 m and 14 s over 2000 m. The bar turns white above 82%. The rivals have it too.
- **On a phone** the right thumb works the blades and the left one pushes, each on its own half of the screen. Left-handed players swap them in the main menu (kept in `rowflow-hands`).
- **Full screen**: a button in the main menu, hidden where the browser cannot do it.
- **As an app**: `manifest.webmanifest`, the icons and the `apple-` tags let a phone put the game on the home screen without toolbars. This only works from its own address, such as GitHub Pages (`.nojekyll` is for that), not from the artifact page. A phone without full screen (iPhone) gets a button in the main menu that explains it.
- **Overlap, and one push after the other** (`JOIN`, `TURN`). The back joins at 45% of the leg drive and the arms at 35% of the back swing, so in a pushed stroke of 0.76 s the legs work until 0.45 s
  and the arms from 0.33 s. A push goes to one part at a time: legs until 83% down, then the back until 76%, then the arms. That gives windows of about 0.23, 0.18 and 0.23 s.
  The part you push gets a red tint on the rower, which fades in about a second after you let go (`glow` in `view.js`). That is why only the face gets redder from fatigue, not the arms and legs. It tells what you did, not whether it was good.
  Before this the legs were half done when the blades were in, which left 0.09 s for a leg push. Each part has its own use: legs lift most and last longest, arms give the most speed for one push
  and raise the rate (`RUSH.part`), but empty in about 40 s. Steady speed: no push 4.6 m/s, legs 4.9, back 4.9, arms 5.1, legs and back 5.2, back and arms 5.4, everything 5.8.
- **Sprint strokes** (`SPRINT`). A catch before you are fully forward gives a shorter stroke at a higher rate. The blades then hold less all the way and it costs lift
  and flow, unless you push: a push within about 0.1 s after the blades are in, with fresh legs, wins back up to 90% of that (`makeUp`). From 0.12 s early it is a full
  sprint stroke, with more power and more hold on the water. Beyond 0.2 s early that fades, and at 0.36 s nothing is left. Steady speed: no push 4.6 m/s, push 5.8,
  sprint 6.8 for about ten seconds. 500 m without timing errors: a push every second stroke 100.3 s, pushing
  all of the last 100 m 99.2 s, sprinting there 97.5 s, over the last 150 m 97.2 s, all race 99.5 s. Over 1000 m: every second stroke 201.6, all 200.7, sprinting the last 150 m 198.5, all race 205.8 s.
- **Quick strokes** (`QUICK`, `snap`). An early catch followed by a push that leaves the legs out. It wins back what the early catch costs, just like the push of a sprint, with more power, more hold on the water
  and a faster way forward. Best 4 s from 80% reserves: back and arms 6.6 m/s at rate 62, arms 5.6 at 56. The legs rest, but back and arms are empty after about ten seconds. After a good catch the same push is an ordinary
  one: 5.5 m/s at rate 39 and 5.1 at 36, against 33 without a push. (A version where it also worked after a good catch made the rate jump all the time.)
  Rivals sprint at the end, as long as their back and arms allow (`dares`).
- **Pushing at the right moment.** The blades need `BURY` seconds to sink in. A push before that shoots the legs down
  without moving the boat (`SHOOT`). The legs stay fresh, but the back and arms pay for it (`STRAIN`).
- **Clean release.** At the release the blades drag water along: it brakes the boat (`WASH`) and the lift settles faster
  (`WASH_SINK`). Without focus that takes `WASH_NORMAL` seconds. With focus it stops when the last key is let go, so
  letting go together with the blades costs nothing. Letting go early makes it last `WASH_EARLY` times as long as you
  were early. In a 500 m race 0.1 s off costs about 0.8 s, and 0.4 s off is slower than no focus at all.
- **Lift.** A long stroke with pressure that does not dip raises the hull (`RISE_UP`, `DIP`) and it settles again
  during the recovery (`RISE_DOWN`), and fast when the blades stay in after the stroke is done (`RISE_STUCK`). A fully lifted hull has `RISE_DRAG` less drag. How much a real hull rises was not
  researched; this is tuned.
- **Where to spend it.** A search for the fastest 500 m uses back and arms in the start, only the legs halfway and back
  and arms again from 85%: 106.5 s, against 108.5 s without focus and 108.9 s for all three keys in every stroke.
- **Coming forward** (`RUSH`, `setPace`). The recovery takes as long as the stroke before it says, not your rhythm: 0.93 s after a normal stroke at 5 m/s, less after
  a harder one (force, so a short hard stroke counts fully), less in a faster boat and less again after a sprint stroke or a quick one (early catch, back and arms). Never under 0.5 s, and tired legs are slower.
  80% of a change comes right after that one stroke. Cruising without a push is rate 33, pushing brings it to 41 in five strokes, sprinting to about 60 within a few strokes. It drops as you tire.
- **Moving yourself.** The slide costs energy with the cube of the rate, mostly from the legs (`MOVE`, `MOVE_COST`).
- **Catch.** The water missed is timing error x boat speed. In a slow boat a hasty catch costs nothing.
- **Start.** The blades wait in the water at half slide; space moves the boat. The water can only hold so much
  force on the blades, and more at speed (`HOLDS`). Beyond that they tear loose (`TEAR`), so each start stroke can take
  more power than the one before. In a boat lying still, crouched legs are nearly stuck (`CROUCH`) and a blade far from
  square slips (`STILL_GRIP`, `STILL_ANGLE`). At speed the blade works as a wing (`LIFT`), and full length wins.
  Nothing in the code rewards short strokes as such.

- **Crab.** Only a late release can cause one, and then it is a chance. From `CRAB_FROM` seconds after the end of the stroke the risk grows with
  every moment longer (`CRAB_RISK`), with tired arms (`CRAB_TIRED`), and most when the arms are worse off than legs and back (`CRAB_ARMS`).
  From the formula: fresh 17% at 0.25 s late and 44% at 0.35 s; everything empty 37% and 77%. Up to 0.12 s late there is none, however tired you are. The arms
  bar blinks from `CRAB_WARN` times the normal risk. (A crab in the water that you hit is something else.) The stuck oar brakes the boat (`CRAB_BRAKE`) until it is
  back: `CRAB_SLOW` seconds on its own, and each press of Z, X or C does `CRAB_TAP` of the work.

## Reading the water

There are no words about a stroke: which stroke is best depends on the wind. The water shows it:
- Catch on time: a few drops. Too early: a high splash ahead of the blades. Too late: a low sheet to the stern and a white track while the blades miss water (`catchSplash` in `view.js`).

| You see | It means |
| --- | --- |
| Size of the puddle | Length of the stroke x force on the blades (`pull`) |
| Color of the puddle | Accuracy of catch, push and release: dark is exact, paler is further off, blades torn loose by pushing too hard, or arms stuck against the wind |
| Splashes when the blades go in | Caught too early |
| A white streak, then a small puddle | Pushed before the blades were in |
| One oar behind the rower | A crab |

Open: what a slightly late release should look like.

## Reading the other boats

- The part of the body that is working lights up with its power, and the oars bend.

- The face gets redder, sweat flies and the back slumps as the reserves drain.
- Puddles: the distance between them is the length of run per stroke; big and dark means a good stroke.
- Splashes at the catch or release mean bad timing.
- Oar angle and body show the stroke length and rate directly.

The computer crews have the same body, the same rules and the same three actions. They only differ in timing
error and race plan.

## Choices still open

1. **Conditions.** Head, tail and cross wind; waves that move the timing.
2. **Balance and steering.** Option: uneven timing makes the boat roll and drift towards the buoys.
3. **Rower types.** Strong legs, big engine or fast sprinter, with training between races.

## Later: setting up the boat

- **Rigger height:** how deep the blades go. Too deep costs drag and a slow release, too shallow slips.
- **Gearing:** inboard and outboard oar length. Heavy gearing moves the boat further per stroke but loads the legs and
  hurts the start; light gearing asks for a higher rate.
- **Blade size:** a larger blade slips less and carries more force, but drags more in the water and catches more wind.

In the model these map to `GEAR`, `GRIP`, `BURY`, the release drag and `ANGLE`.

## Sources

- Kleshnev, Power in rowing: https://ojs.ub.uni-konstanz.de/cpa/article/view/2258
- Kleshnev, Propulsive efficiency of rowing: https://ojs.ub.uni-konstanz.de/cpa/article/view/4054
- Tachibana, leg drive and trunk swing: https://coachsci.sdsu.edu/csa/vol111/tachiban.htm
- Stroke variables in 2000 m races, single sculls and pairs: https://pmc.ncbi.nlm.nih.gov/articles/PMC7739831
- Pacing of medal winners: https://pmc.ncbi.nlm.nih.gov/articles/PMC8728896
- Garland, pacing in elite 2000 m rowing: https://pmc.ncbi.nlm.nih.gov/articles/PMC1725010
- Aerobic and anaerobic contribution: https://pmc.ncbi.nlm.nih.gov/articles/PMC4535249
- Work above critical power (W' balance): https://pubmed.ncbi.nlm.nih.gov/22382171/
- Physics of rowing: https://eodg.atm.ox.ac.uk/user/dudhia/rowing/physics/basics.html
- Stroke rates in a race: https://usrowing.org/learn-about-rowing/overview/the-race
- Course and buoys: https://d2cx26qpfwuhvu.cloudfront.net/worldrowing/wp-content/uploads/2024/03/04135550/2024-Online-Clinic-Technical_Installations.pdf

## Career

The game opens in the shed. There is no story: train, tune the boat and race. An earlier version with dialogues and a repair intro is in commit fdd494f.

- `career.js`: weeks, training, money, races. `setup.js`: how skills and boat parts change the numbers in `sim.js`. Both run in node, so balance can be tested without a browser.
- `shed.js`: the screens and training games. `art.js`: the drawings. `game.js` rows the race through `regatta.race(config)`.
- A week has three actions: erg, weights, run, repair job or rest. Then a race: 250 m, 500 m, and the village race (500 m), which repeats weekly until you beat Vos, and after that for fun.
- Skills run from 0 to 20 (20 = the rower in a quick race). You start at 3. With the same rowing, level 3 is about 8 s slower over 500 m than level 20.
- Tiredness above 30 lowers your reserves and recovery at the start of a race.
- Every part has a downside. The first boat and a full set of the most expensive parts are about 2.3 s apart over 500 m with perfect timing, so more than the 1.5 s aimed for. With sloppy timing the wide hull is the fastest.
- Gearing makes less than about 1 s difference. It is the weakest choice in the shed.
- Simulated players with decent timing who train twice and rest once a week beat Vos at the first try in about half of the careers; without rest in about 1 of 10, and with only repair jobs in 1 to 2 of 10 (small samples of 14 careers).
- The career is saved in the browser (localStorage, key `rowflow-career`), so it doesn't follow you to another device.

Not in yet: rigger settings, oar stiffness as a separate choice, races after the village race.

### What a focus press costs

Every press of Z, X or C costs what a perfectly timed press would have cost for that stroke, however short, early or late it was. What was not paid during the drive is settled at the release. Before, a tap or a badly timed press was almost free, and pressing C late was even the fastest way to row. The surcharge (`FOCUS_COST`) went from 0.60 to 0.40, so the keys still pay off: over 500 m about 106.9 s with back and arms at the start and finish, 107.7 s with all keys on every stroke, 109.1 s without keys.

### Legs lift the boat, lift feeds back and arms

- **Lift comes from timing.** A clean stroke without a push lifts the hull to about 0.36, with the legs 0.58, with everything well timed about 0.75, in a strong tailwind about 0.85-0.9. It takes 0.26 s to rise, and tired muscles hold it up less. The bar is not meant to be full.
- **Lift feeds back and arms** (`LIFTED`): their extra power runs from 0.55 times with the hull low to 1.45 times with it fully lifted. So legs help the back, and legs and back help the arms.
- **Slow boat, high rate** (`BITE`): back and arms give up to 1.8 times their extra power, and the water holds the blades better (`BITE_HOLD`). It fades out between 2.5 and 5.5 m/s and only counts above rate 28. The first stroke has no rate yet, so pushing too hard there still slips.
- Both are bonuses on the boat, not on the energy you spend.


500 m without timing errors or crabs: back and arms at the start, legs midway, all keys for the last 15% 106.9 s; all keys on every stroke 109.0 s; no keys 109.6 s. Over 2000 m 423.7, 427.2 and 430.9 s. These replace the times above. For that, a press of back or arms now costs more than one of the legs (`FOCUS_COST` 0.70 against 0.40); at 0.40 for all, holding every key the whole race was the fastest. The effect is chosen for the game; no measurements of it were found.

### One Push button (test, default)

Catch and release stay the same. One second button adds power to whatever part is working (`push()`, `engage()` in `sim.js`): any letter key, the right half of the screen on a phone, or the right mouse button. The Z, X, C keys are still there as a choice in the quick race menu and under "How to row".

- You pay for as long as you push. Letting go halfway is a choice without a penalty (only legs); letting go together with the release takes the oars out clean; hanging on after it drags.
- Best moment: 0.10 to 0.20 s after the catch. Steady 500 m at rate 31: 108.8 s there, 111.6 s at 0.25 s, 114.2 s at 0.40 s. Exactly at the catch 118.8 s, about the same as never pushing (118.9 s at rate 30).
- Holding Push down all the time is the worst choice: every push starts before the blades are in and drags after the release.
- Best plan found over 500 m: everything or back and arms at the start, legs midway, everything for the last 15%: 106.6 s. Pushing the full stroke all race at rate 30: 108.3 s. Over 2000 m 422.5 against 425.3 s.
- Skipping one part in the middle (legs and arms, no back) takes two pushes.
- Rivals still use a press per part, with the same strength and nearly the same cost.

### A longer arm stage and slower bars

Before, the arms worked alone for only the last 0.12 s of a stroke. Letting go at 85% of the pull left them at 97 to 100% while the back fell to 20% in 20 s.

- The arms now join halfway the back swing (`JOIN_ARMS` 0.55) and cover 34% of the handle travel (was 27%). They work from about 0.37 to 0.65 s after the catch.
- Tanks are twice as big (`RESERVE`), with a smaller steady supply. Pushing the full stroke at rate 34, legs/back/arms go to 89/53/33% after 20 s and 74/20/17% after 45 s.
- Recovery without pushing is equal for all three: about 0.8% per second at rate 32, 1.1% at 28, 0.4% at 36.
- A push that starts late helps only the part that has just taken over, so arms only and back with arms are real choices.
- Crab risk from empty arms starts below 20% (was 25%). Vos spends the first 17% of the race flat out (was 25%).

Simulated, no timing errors, 500 m: full start, legs midway, everything for the last 15% 106.0 s; full stroke all race 107.3 s; no push 110.9 s. Over 2000 m 420.6, 429.5 and 433.0 s. These replace the times above.

## The Bosbaan: scenery, wind, crabs and difficulty

Push is now the only way to add power. The Z, X, C keys are gone, and the rivals push with the same button (`Crew` in `sim.js`).

### Main menu and race screen

The game opened with two choices: Quick race, or Story mode (the shed with training, boat parts and three races). Story mode is out for now. Both go through the same race screen before the start. Answers are in `CHOICES` in `course.js` and are remembered in `rowflow-race`.

| Question | Answers |
|---|---|
| Course (quick race only) | Bosbaan, Henley |
| Distance (quick race only) | 500, 1000, 2000 m (Henley: 2112 m) |
| Opponents | Easy, Normal, Hard, Extreme |
| Wind | Calm, Light 1.5-3, Fresh 3.5-5, Strong 5.5-7 m/s, Surprise |
| Wind direction | A dial, any direction, or Surprise |
| Crabs in the water | None, A few (every lane passes 3 per 500 m), Many (6) |

- **Opponents only changes the skill of the rivals**: their timing errors and, on Easy, their strength. In story mode it adds -2, 0, +3 or +7 to their skill. Your own rowing, the timing margins and the false start rule are the same everywhere.
- Waves follow from the wind and do leave less room in your timing; choose Calm to row without them.
- The test row in story mode is always calm and without crabs, so that times can be compared.
- Winner over 500 m in light wind with a few crabs, simulated: 123.1, 115.1, 112.1 and 110.0 s. A simulated player with 45 ms of timing noise wins 100, 100, 58 and 0% (24 races each).

### Length of the course (`SCALE` in `course.js`)

A metre on a sign is 0.8 m of water (`SCALE` in `course.js`), so races are 20% shorter than their name: 500 m takes about 1:24, 1000 m 2:50 and 2000 m 5:50 for a decent rower.
Pace per 500 m is in metres of the signs. Crabs and power tens keep their number per race. Before this it was 1 for a while (real distances), and earlier 0.4 and 0.48. Everything still follows `SCALE`, so one number
brings that back; only `GREEN` in `scenery.js` then has to move clear of the bridge. Times in older sections and tables below belong to those shorter courses.

### Speed

A boat surges in every stroke, between about 1:38 and 1:58 at a steady 1:46. The panel shows the average over the last two whole strokes, in whole seconds, once a second.

### After the finish

Crossing the line shows a see-through list of places and times in the upper left corner, which fills in as the others finish. The water stays visible. The full race report opens only with the Race report button or Enter; Space does nothing there, because you are often still rowing. Prizes are counted at the line.

### Wind and waves

- Extra air drag `AIR x ((v + w)|v + w| - v|v|)`: the boat slows down sooner against the wind, and runs on with it.
- Gusts travel with the wind as dark patches and are felt where they are drawn. Trees take up to 20% off the wind in the lanes beside the bank it comes from.
- Waves grow with the wind: up to 25% less room in timing, 5% more drag, 12% less lift, more risk of getting stuck.

### Rowing for the wind (`BREEZE` in `sim.js`)

No recipe per wind: the wind comes from any direction and has two parts, along the boat (`lean`: -1 behind you, 1 against you) and across it (`cross`: 0-1). Full effect from 5 m/s, following the gusts in your lane. What is the best stroke follows from these:

- **Against you.** More air drag, so the boat slows down sooner and the drive takes longer. Waiting up to 0.15 s at the front makes the first part of the stroke up to 10% longer, on the legs. A stroke costs legs, back and arms 120, 100 and 90% more energy: the oars move slower, but the load is heavier and held longer (without this a slow boat would be restful). While they are fresh, holding on pays: more pull at the finish (`hold`). Below 60% of their reserve they start to get stuck (`hung`, complete at 20%): then the end of the stroke holds the boat (`stall`, foam at the blades), and letting go up to 0.24 s earlier spills no water.
- **Behind you.** The boat runs on and outruns the blades. The extra length comes by itself in the last bit of the slide; waiting only misses water, and there is half the room for a late catch or release. The blades hold up to 35% sooner, and the push has to come sooner. A stroke costs up to 12% less energy, but not while you push. The hull comes up up to 30% easier.
- **Tired.** Against the wind empty muscles have 0.38 of their strength left instead of 0.52, and weaken from 57% of the reserve instead of 45%. A push with the legs costs up to 70% less extra there.
- **Across.** Nothing about length. Up to 45, 28 and 24 W for legs, back and arms all the time, and up to 45% less room in the timing. Waves take up to 25% more.
- Rivals wait longer at the front against the wind, and finish earlier once back and arms are tired, better ones more (`readWind`).

Where this comes from (read through search excerpts, coaching opinion rather than research): [Tackling tail winds, British Rowing](https://plus.britishrowing.org/2024/05/20/tackling-tail-winds/), [Headwind versus tailwind rowing](https://fastermastersrowing.com/headwind-versus-tailwind-rowing/), [Tips for rowing in wind](https://www.rowsource.com/coach/four-and-a-half-tips-for-rowing-in-wind). The part about tired arms is ours.

Grid of ways to row, 500 m, 4.5 m/s, without timing noise. Catch and release are s after the normal moment; release 0 is when the oars stop:

| Wind | Best | Time | Otherwise |
|---|---|---|---|
| None | on time, legs and back at start and end | 107.4 | everything all race 111.2 |
| Against | catch +0.13 (rate 27), complete finish until tired, legs at start and end | 135.0 | catch on time 143.7; release 0.19 early 143.1; everything all race 151.6 |
| Behind | on time, everything at start and end | 101.7 | catch 0.07 late 108.9; release 0.07 late 103.2; everything all race 106.1 |
| Side | on time | 112.2 | catch 0.07 early 114.8, late 121.4 |

Speed against the wind by release, with back and arms kept at one level: fresh 4.06 m/s at the end and 3.83 when 0.2 s early; at 45% of the reserve no real difference; at 20% 2.96 and 3.24. Rowing on time without a push, the legs are below 45% after about a third of 500 m against the wind; in calm water they never get there.

The direction is set with a dial on the race screen (degrees: 0 from behind, 90 from the near bank, 180 against). Surprise is any direction.

### The finish (`FINISH`)

The oars go from 50 degrees at the catch to 58 degrees past square at the finish (`ANGLE`; the drawing uses the same). Seat and foot stretcher sit towards the bow to match.

After the arms have done their work the hands travel on to the body for 0.08 s, and the oars keep moving. A perfect release is the moment they stop. Early costs nothing up to 0.07 s, late only up to 0.035 s, half of that with a strong wind behind you; then the blades brake and the lift drops.

### The umpire's launch (`Launch` in `course.js`)

- It follows 20 m behind the bow of the last boat, on the line between lanes 3 and 4.
- When the last boat is more than 18 m behind the boat before it (one boat length of open water, about 4 s), the launch overtakes and then stays 13 m behind the bow of the next one. It drops back again when the gap is under 12 m. It never leaves a boat behind for boats that have already finished, and never crosses the lane of a boat that is near.
- It leaves a trail of waves that roll out at 4.5 m/s and die down in about 16 s. Only sprinting makes high waves; they keep rolling along with the launch for a while after it slows down (`wash`).
- Those waves carry you: up to 45 N forward (`SURF` in `sim.js`), about 70% of the drag at race speed, as long as you are in them and moving. For rivals too. It is a way back for who dropped off. In the first versions they made rowing harder, which only made the gap bigger. Waves of a pleasure boat at Henley still slow you down (`wake`).
- The gap was 42 m at first. In simulated 500 m races that never happened. With 18 m it happens to somebody who really drops off, mostly after 350 m.

### The white bird (`Gull` in `course.js`)

- After 14 to 23 s, and then every 20 to 32 s, one of the two white birds flies to a boat (2.4 s) and drops something. Shares per place, first to last: 6, 4.4, 3, 1.9, 1.1, 0.5 (`likes`), so the leader has about 36% and the last 3%. Half of that for whoever had it the last time.
- Your screen is covered for 5.5 s (`splat` in `scenery.js`, from the old Wild race). A computer rower gets 0.05 s of extra timing noise instead. Nothing in the last 15 m or after the finish.
- With friends the phone that rows the computers picks, and tells the others (`gull`). The moments come from the shared dice.

### Puddles of others

Puddles land on the line between two lanes, where the blades of the next boat go in. In a puddle of a neighbour (within 1.3 m, fading over 8 s, as drawn) the blades hold up to 12% less. Your own puddles never bother you, and level with the others or in front the water is as good as clean. Cost over a whole 500 m between two neighbours, simulated: level 0.1 s, 3 m behind 0.6 s, 6 m behind 1.0 s, 25 m behind 0.5 s, 40 m behind nothing. It counts for rivals too.

### Crabs

They sit on the lines between the lanes, so the oars on both sides can hit them (`line`, not a lane). After a hit the crab hangs on that oar and is gone for the other lane. Every lane passes the same number: each round fills lines 1, 3 and 5, or 0, 2, 4 and 6. Only the place where the blade goes in counts: within 0.7 m of the crab it gets stuck. During the stroke the blade sweeps about 2 m back, and that used to hit crabs you had already passed; now they duck. The ring is as big as the danger. It turns red when a catch at your rhythm would land on the crab, and while you wait at the front it shows what a catch right now would do (`willHit`): in 400 simulated approaches 91 of 94 hits were announced, with 2 false warnings. You avoid it with the catch only: earlier, or a moment later. Rivals look ahead too, and miss more when they are sloppy.

### What stands there (`scenery.js`)

Free interpretation of the real place, seen from the text and photos below; positions along the bank are approximate, except where noted.

- Finish tower by Mecanoo, 2005: two rectangular volumes of different heights, glass to the water and zinc on the other sides, jury below and speaker above. https://arcam.nl/architectuur-gids/finishtoren/
- White double drawbridge that carries the cycle road over a side ditch, 200 m before the finish.
- The boathouse with standing room on its roof, a listed building. https://rijksmonumenten.nl/monument/506203/botenhuis-bosbaan-met-staan-tribune-op-het-dak/amstelveen/
- The green terrace and the wind (west-east course, south-west wind, trees). https://www.amsterdamsebos.nl/nieuws/renovatie-bosbaan-omgeving-ter/ and https://delta.tudelft.nl/en/article/wind-speelt-spelletje-met-bosbaan-clone
- Every 500 m a cable with yellow lane numbers; yellow signs on the bank with the metres of the full 2000 m course, so a 500 m race starts at 1500.
- Every boat has its own coach on the cycle road, in the colour of the boat. They all have a megaphone. The view zooms out at the drawbridge and the finish.

## Henley (`COURSES` and `Crossing` in `course.js`, drawing in `henley.js`)

A second course, for quick races. Rowing works exactly the same; the place and the race are different. To add a course: an entry in `COURSES`, a view that extends `RegattaView`, and a line in `views` in `game.js`.

**From the sources.** 1 mile 550 yards (2112 m), upstream, two boats, from Temple Island. The Barrier is at 2,089 feet, Fawley at 3,435 and the finish at 6,930; both have an intermediate time. The lanes are called Berkshire and Buckinghamshire. The umpire follows in a launch with guests, raises a red flag at "Attention" and drops it at "Go". The enclosures are on the Berkshire bank along the last part. On our screen Berkshire is the far bank, so that fits the map.

**In the game**

- One rival. The draw decides your side, and you hear it before "Attention". A false start still gets a waving red flag; there is no white flag here.
- 500 and 1000 m row the same course, squeezed, so you always pass the island (shorter over 500 m), Barrier, Fawley and the enclosures. Remenham Club only fits from 1000 m. The boards with miles only stand there on the full 2112 m.
- At the Barrier and Fawley you see how far you are up or down, in lengths. The result is a verdict: feet, a canvas, lengths, or "easily" above 5 lengths.
- **A pleasure boat crosses** through an opening in the booms just past halfway, and on the full course a second one at 72%. It leaves when the first boat is 58 m away and is always out of the way in time: at least 21 m free in 160 simulated races. Its waves stay, and both boats row through them. At the real regatta crossing is only allowed when no race is in progress.
- The launch passes later than on the Bosbaan (36 m gap) and stays 23 m behind the leader, because there is less room between the booms.
- No stream: the summer stream would only make every time a little slower. Bends in the wind around the island are left out too.

**What stands there**: the temple of 1771 on the island, booms with white posts, timing huts, Remenham Club, marquees and striped stands, bandstand, the stand with two decks at the finish, boat tents, Leander Club, St Mary's church and Henley Bridge. Along the booms lie moored boats. Spectators wear blazers in club colours, ties, boaters and summer dresses; there are 90 different ones, each drawn once and copied. Positions between the named points are approximate.

`RESERVE` is one number for all distances. No timing errors, seconds over 500 / 1000 / 2000 m: never pushing 47.1 / 90.3 / 176.6,
one stroke in three 44.8 / 84.7 / 166.9, one in two 43.2 / 83.1 / 165.5, always 40.3 / 80.8 / 165.3. So over 500 m you can go all out,
and over 2000 m half the pushes give the same time. Rivals start their final sprint when they have 38 to 52 s to go with fresh back and arms,
later when those are tired (`dares`): over 500 m that is right after the start.

Sources (read through search excerpts): https://www.hrr.co.uk/about/regatta-course/ , https://en.wikipedia.org/wiki/Henley_Royal_Regatta , https://users.ox.ac.uk/~quarrell/hrrcourse.html , https://users.ox.ac.uk/~quarrell/HRRrules.html , https://heartheboatsing.com/2019/07/18/beyond-the-stewards-enclosure-part-i-the-start/ and the photos and map from the player.

## The first row at Thêta (`lesson.js`, drawing in `theta.js`)

Whoever opens the game for the first time starts here, and goes to the main menu afterwards. "First time" means: no lesson done or skipped (`rowflow-lesson`), and no race settings, tips, name or look saved. A room link goes to the room. It is always there under Learn to row and How to row.

- No rivals, lights, launch, gull, crabs or wind. You go when you want.
- Exercises (`STEPS`): row away, full strokes (8), the release (6 good strokes), the catch (6), full push with both buttons (8), only legs (8), rest without pushing (6), sprint above 45 a minute (6: more, and you are too tired to get there), a power ten to the last bridge. The card says what a power ten is while you row it, and explains it when you push before the catch. After a crab it explains that you have to let go before the end of the stroke; that stays for the next three strokes. After 24 strokes you go on anyway, but in the exercises with pushing only strokes with a push count for that: without the button you don't get past them. The rest comes before the sprint on purpose: it brings the rate down again and shows that the bars fill up.
- The coach on the cycle path shouts what to change, in a balloon, with the same voice as in a race.
- Club members row home the other way. They are normal rowers that are drawn in a mirror (`mirror` in `theta.js`).
- No names on the water: anybody has to understand it, also who doesn't know the club. Its colours are yellow and a little brown.
- The place: raft, clubhouse and boat truck of E.S.R. Thêta, the white bridge, anglers who lift their rod for you, duckweed and falling leaves. The bridge of Geldrop is only put down when the last exercise starts (`geldrop`), 115 m ahead; the canal bends before it, but only in the drawing. After photos, not measured.
- `Course.SCHOOL` is not in the list of courses, so nobody can choose it for a race.

## Tips for new rowers (`tips.js`)

One at a time, in the race itself: hold on green, let go at the body, hold again fully forward, push. A tip stays until you did it well two or three times (at most 9 strokes) and says "A bit later" or "A bit sooner" meanwhile. Two more wait for their moment: tired, and the first power ten.
What you know is kept in `rowflow-tips`. The cross hides them all; How to row has a button to get them back.

## Close finish in slow motion (`replay.js`)

Within 0.6 s for the win, 0.5 s around your own boat or 0.3 s for third place, the finish is shown again before the podium: from the side, over the whole screen, about 16 s, with Skip (or Enter or space). Every 1/60 s the last 60 m of
all boats are recorded (`Replay.note`). `Cinema` is a `View` with a perspective camera, so the boats are drawn by the same code. Shots: along with the boats, the faces of both rowers, and then the camera exactly on the finish line:
only there perspective can't lie about who is first. The place of a boat is worked out from its speed, counted from the line at its official time, so jumps in a friend's boat don't show. With reduced motion only the photo is shown. The music (`drama` in `sound.js`) is timed on the shots.
If a friend stops rowing, the ceremony starts 60 s after your own finish.

Until then the list on the water keeps the secret: PF instead of the time, no place number, and the two in the order of their lanes. Your own time and place in the numbers are hidden too.

## Podium (`podium.js`)

When every boat is over the line the game goes to the podium by itself (`ceremony` in `game.js`): third, second and first hop onto their steps at 0.15, 1.9 and 3.8 s, on the bars of the
fanfare, and get bronze, silver and gold. They wear the looks of the race, so it is the same for friends. With two boats (Henley) there are two places. Then the race report. The fanfare and the march after it (D, 126 bpm) are made in `sound.js`.

Swans that chased you and a plane from Schiphol with a gust were in one version (commit c55aa7f) and removed on request.

## Sound

`sound.js` makes everything with Web Audio, except the music of the race. It reads the race every frame and changes nothing in it. Sound and music have their own switch (kept in `rowflow-sound`).

- **Your stroke** tells you what you would hear in a boat. The seat rolls, higher as you come forward, and stops at the front. A clean catch is a plop, too early a soft, high splash,
  too late tears. A clean release is a double knock with a small ring, a bad one is dull and gurgles. Push, hull, bubbles and breathing follow force, speed, flow and fatigue. There is no beep
  at the right moment: that would make it a rhythm game.
- **Crabs**: claws snap as long as the red ring is there, and louder when one grabs your oar. A crab from tired arms has only the thud and the splash.
- **Around you**: rivals left and right as on the screen, launch, wind and gusts, ducks, bicycle bells, the crowd from 130 m before the finish, umpire, bell for a false start, a horn for every boat on the line.
- **Coach** (`coaching` in `sound.js`, `coach5.mp3`): yours shouts when you pass a boat or are passed, once it has lasted half a second and at most every 4 s, not in the first 7 s; and on every stroke of a power ten.
  The other coaches do the same for their boat, softer with distance, each at another pitch, at most two at a time and in a power ten every third stroke. The megaphone on the cycle road shows who shouts. It is a very excited person with a bit of chicken in the voice, on purpose: real words, gibberish and half chicken were tried first. Torn by a megaphone horn. Made by `docs/make-coach.py`.
- **Music**: in a race `race.mp3`, "Game 8 bit" by inono777, chosen by the owner of the game (128 kbit/s, 3.5 dB softer than the original). It starts with the race, also when you race again, and loops
  on the beat from bar 104 to bar 9 (176 bpm). It loads after your first click, so it is ready before a race. The menu has its own upbeat song of two minutes in D, made in `sound.js`; that also plays
  in a race if the file doesn't load. Neither follows the rowing: a first version that started a bar at every catch was not liked.
- After the finish the hull, the bubbles and the crowd die away in a few seconds.

Story mode is out of the game for now. `shed.js`, `shed.css`, `career.js` and `art.js` are kept but not loaded.

## Power ten

Whoever passes a distance marker with more than 60% flow (`TEN`, the line in the Flow bar) earns a power ten: ten strokes in which a push costs no more
than a normal stroke. It stays ready until the next marker, and you never hold two. Enter or the button starts it. Markers (`markers` in `course.js`) are
every 250 m on every course: 1, 3 and 7 over 500, 1000 and 2000 m, 8 on the full Henley course, none in the 250 m sprint of story mode. Henley has no signs there. Rivals earn it the same way and use it right away; the strokes count down above every boat.

Simulated, perfect timing, pushing every second stroke: 500 m 103.3 s without and 101.7 s with, 1000 m 207.0 and 201.2 s, 2000 m 415.9 and 402.4 s. The levels
keep their order.

There was a Wild race with items, a slipstream, a cheering crowd, ducks and a seagull for one version (commit 34efe4c). It was removed; the power ten comes from there.

## Which boat is yours, and what the coach says

- A yellow sign "YOU" with an arrow above your head, drawn over everything else, and a slightly lighter lane. The other boats have their name behind the stern. Not in the lesson: there you are alone.
- `advice.js`: after every stroke from the fourth the coach may say one thing, at most every 6.5 s, for 2.8 s, at the place of the umpire's calls. Only a fault that came back in two of the last three strokes, the costliest first (`FAULTS`), the same one again after 14 s at the earliest, and "That's it!" once three strokes are better. Also: use your power ten, and 30 s before the line: sprint. That is where a sprint wins most in simulated 500 m races.
- Silent while the umpire calls something, while a tip for new rowers shows, and when switched off under How to row (`rowflow-coach`).

## Introduction before the start

`intro.js`, state `intro` between the menu and `start`. As in a live stream of a world championship: 2 s of the whole field with the course, distance and wind, then 2.1 s for every boat from lane 1 to 6, from the boat to the face, with lane, name and a line about the rower (for the computers how they divide the race: `about` in `RIVALS`). It uses the camera of the slow motion (`Cinema` in `replay.js`) in daylight. Alone you can skip it with the button, a tap on Space or Enter. Not after a false start, and not in the lesson. In the first 0.6 s after it a tap is no false start.

## Where the camera is

The lanes slant over the screen, so an outer lane used to sit up to 6.6 m more to the left or right than the middle one, and up or down as well. `draw` in `view.js` now puts your own boat at the same place from left to right in every lane, and halfway to the middle in height.

## Racing friends

`friends.js`. Up to six phones in one room with a five-character code, over Supabase Realtime (project "Rowflow races", free plan). There are no tables: phones only pass messages through a public channel per room,
so the publishable key in the file opens nothing else. It works on the game's own address and on localhost, not on the claude.ai page, which may not connect to other servers.

- **Room.** The first phone is the host: it keeps the list, the settings and the clock. When it is silent for 12 s the next one takes over. Other phones measure how far their clock is off with six short messages.
- **Start.** The host sends a seed, the lanes and the moment of the green light. The seed gives everybody the same wind, crabs and computer rowers. Too early costs you 2 s; there is no recall for everybody.
- **Colours.** The same on every phone: your look goes along with your name. If you never chose one you get the first colours nobody has. Two friends may choose the same colours; computer rowers never have a friend's. Your own name on the water is yellow.
- **Boats.** Your own boat is always rowed on your own phone, so a slow line never hurts your timing. Phones send strokes (`Log`) and every phone rows the other boats itself (`Echo`), a moment late, but steered to where the
  boat must be now: on average 0.5 m off, also with half a second of delay. Finish times are those of the rower's own phone.
- **Lost connection.** Every 3 s a heartbeat; no answer at all for 6.5 s and the line is made again (a phone that changes network doesn't tell). Meanwhile the boat rows on by itself on the other phones, for 12 s at most; after that it is "(gone)". Back on the line, everybody sends the finish times once more. A time of a rower who lost the connection is waited for until 25 s after your own finish.
- **Late strokes** can come in all at once after a gap. Until version 43 that gave a rate of infinity, a boat without a position, and a broken camera, order and sound. `Echo.mend` is the safety net.
- **Ready.** Every guest taps "I'm ready"; whoever starts the race can only do so when nobody is left waiting. It is asked again before every race. It travels with `hi` and in the list of `room`.
- **Introduction with friends.** The host sends when it begins (`intro`) and the green light after it, so everybody sees the same shot at the same time. It can't be skipped.
- **Computer boats** are rowed by the first person on the start list, and by the next one when that phone leaves.
- **A phone that was busy** catches up, so pausing gives no advantage.
- **Limits.** The free plan allows about 100 messages a second, counted for the sender and for everyone who receives them, for all rooms together. So with six people a phone sends every 0.6 s, with two every 0.2 s: 60 a second at most.
  Two full rooms at the same time can be too much. Supabase pauses free projects that are not used for a while; then the project has to be restored in its dashboard.
- **Not protected against cheating**: phones are believed.
- Not exactly the same everywhere: the launch and its waves follow the boats as each phone sees them.

## Your rower and boat

`look.js`, with the drawings of `art.js`. Behind the round picture at the top left of every menu: face (skin, hair, eyes, lashes, eyebrows, nose, mouth, ears, chin, beard, extras), body (build, biceps, suit and stripe) and boat: colour and material of the boat, colour and shape of the blades. Only looks, nothing gets faster. The blade shapes (`BLADES` in `view.js`) are drawn larger than life, or you couldn't tell them apart in a race.
A look is one character for each choice (`rowflow-look`), so new answers go at the end of a row and new questions at the end of the list. In the race you see the build, biceps, hair and beard; the rest of the face is too small there.

## The numbers at the bottom

They lie on the water without a background. The page is fixed to the visible part of the screen and stays clear of the notch and the bar at the bottom (`env(safe-area-inset-…)`); `view.foot` keeps the boats above the numbers.

## A new version

Phones keep old files for a while, and then mix them with new ones. So with every change, raise the number in `index.html`: `?v=46` behind every file and "Version 46" at the bottom of the main menu.
