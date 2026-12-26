# Corner Coach

You don't fight. Your agent does, and it only knows what you tell it. Before each
of five rooms you see who is coming and from where, and give the agent a short
plan in your own words. You get one timeout in each fight to change it. Three lost
fights end the run.

```sh
npm ci
npx vite --open /demos/corner-coach/              # play it
node demos/corner-coach/build.mjs <new-directory> # one self-contained file
```

Add `?autoplay` to the address to watch it coach itself.

## How it is made

The rooms, upgrades, gold and king are [Cinder Keep's](../cinder-keep/README.md),
with pillars, more enemies and a twist for each room.

| Piece | Where |
| --- | --- |
| Pillars, twists and what a coach can scout | [`room.ts`](room.ts) |
| Enemies and the agent walk around pillars | `route` on `seek` and `pointer` |
| A plan as data, and words turned into one | [`plan.ts`](plan.ts) |
| The agent, with its slow reactions and mistakes | [`agent.ts`](agent.ts) |
| The run, the replays that judge a plan, and the briefing | [`contest.ts`](contest.ts) |
| Everything on screen but the room | [`hud.tsx`](hud.tsx) |

A plan has five settings: how close to fight, where, what gold is for, whether to
go for power-ups (or save them for the last wave), and when to back off. The page finds them in what you type by
looking for words it knows. It is not a language model, so it can miss what you
mean. It says back what it understood, and you can change each setting by hand.

The agent looks at the room three times a second and misjudges a little. Its luck
comes from a seed. After each fight the page plays the room six more times with
your plan and six times with none, with the same luck for both. That tells a
good plan from a good performance. A fight that takes three minutes is lost.

## Does the plan matter?

Wins in 240 rooms from different points in a run:

| Room | Rooms | No plan | One plan | Coached |
| --- | --- | --- | --- | --- |
| Sharpshooters | 52 | 3 | 18 | 31 |
| Treasure room | 35 | 13 | 27 | 32 |
| Two fires | 40 | 13 | 27 | 28 |
| Quick feet | 33 | 6 | 21 | 26 |
| Full house | 32 | 12 | 32 | 31 |
| The throne | 48 | 14 | 44 | 44 |
| All | 240 | 61 | 169 | 192 |

`Coached` has a plan for each kind of room. `One plan` always holds the middle and
builds totems. That is a strong habit: reading the room only clearly beats it in
the first and fourth rows and in the treasure room. `npm run trials --
corner-coach 40` plays a smaller sample.

## Can a language model coach?

Yes, in one small test in December 2026. A language model got the text that
`briefing` makes for 18 rooms, with what each setting means, and nothing about
which plans win. It wrote one plan as JSON for each room. Each plan then fought
eight times:

| Plan | Won |
| --- | --- |
| None | 69 of 144 |
| A random one each time | 101 of 144 |
| The model's, as JSON | 119 of 144 |
| The model's, typed as a person would and read by `readPlan` | 113 of 144 |
| The one that `usualPlan` has for each kind of room | 129 of 144 |

The rooms were tuned after the plans were written, so take the numbers as a rough
guide. The typed plans were also used to improve `readPlan`. The model wrote plans
before the fights. It didn't steer the agent, and nobody has tested whether it
could use the timeout well. The page itself calls no model.
