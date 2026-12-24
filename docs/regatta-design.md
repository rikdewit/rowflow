# Regatta: how real rowing became a one-button game

Play it at `/regatta/`. Hold space: blades in (catch and drive). Let go: blades out (release).
Everything else follows from those two moments. `sim.js` holds the model, `view.js` the picture, `game.js` the race.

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
| Stroke rate | Single sculls start at about 38-42 and settle at 32-36 | You set it: catch slightly early to go up, wait to go down |
| Pacing | Fast-slow-slow-fast is usual; medal winners row more evenly | Even or slightly fast start wins; going all out from the start costs about 3 s over 500 m |
| Course | Six lanes, buoys about every 10 m, a different colour in the first 100 m, red in the last 250 m | Same, with narrower lanes so that all boats fit |

## Reading the other boats

- Skin gets redder, sweat flies and the back slumps as the reserves drain.
- Puddles: the distance between them is the length of run per stroke; big and clear means a good stroke.
- Splashes at the catch or release mean bad timing.
- Oar angle and body show the stroke length and rate directly.

The computer crews have the same body, the same rules and the same two actions. They only differ in timing
error and race plan.

## Choices still open

1. **Drive power.** Now every drive is full pressure. Option: the first moments of the hold set the pressure.
2. **Start strokes.** Now only the first is short. Option: reward the real half, three-quarter, full sequence.
3. **Conditions.** Head, tail and cross wind; waves that move the timing.
4. **Balance and steering.** Option: uneven timing makes the boat roll and drift towards the buoys.
5. **Rower types.** Strong legs, big engine or fast sprinter, with training between races.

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
