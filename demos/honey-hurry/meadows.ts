/**
 * A hundred meadows. Each line of `RECIPES` says what is in one, and `draft` lays it out
 * by luck. The maker keeps the draft that is as hard as its place in the list asks for.
 */
import {
    type Luck,
    createLevelMaker,
    easeCurve,
    ramp,
    readRecipes,
} from '../../src/gamespec/levelMaker';
import type { Point } from '../../src/gamespec/spec';
import { judge } from './judge';
import { type LaterMeadow, WAY_NAMES } from './later';
import { picks } from './picks';
import { FIRST, type Thing, gap } from './spec';

/**
 * `Name: things | twists`. Every ten levels something new comes along, first by itself,
 * and then together with what is known. The last ten have it all. The tenth of each has
 * the rival queen.
 */
export const RECIPES = `
First Flight:
Second Helping: stone log
Golden Squeeze: gap gap
Log Jam: log log log
Quick Showers: stone gap | quick
Long Afternoon: stone log gap | long
Rolling Stones: stone stone stone stone
Twice as Tight: gap gap log
Lean Pickings: stone gap | scarce
The Rival Queen: rival gap gap stone

Toadstool: toadstool
Under the Cap: toadstool stone gap | quick
Wait It Out: toadstool toadstool log | quick
Dry Spell: toadstool gap stone | long
Umbrella Town: toadstool toadstool toadstool | quick
Gold and Caps: toadstool gap gap
Hop to It: toadstool log log | quick scarce
Mushroom Ring: toadstool toadstool stone stone gap
Puddle Jump: toadstool stone log | quick
Queen of the Cloudburst: rival toadstool gap stone log | quick

Sticky Spot: web
Two Webs: web web stone
Tear Through: web web gap
Cobweb Lane: web web web log
Dew Drops: web toadstool | quick
Sticky Gold: web gap gap stone
Silk Road: web web log log | long
Caught in the Rain: web web toadstool gap | quick
Thin Threads: web web stone gap | scarce
Queen of Webs: rival web web web gap toadstool

First Breeze: | wind
Tailwind: stone log | wind
Windy Gap: gap gap | wind
Blown Dry: toadstool stone | wind quick
Kite Weather: log log stone | wind long
Fluttering Webs: web web | wind
Petal Storm: stone gap toadstool | wind
Hold Your Line: gap gap log | wind scarce
Whistling Woods: web log stone gap | wind
Queen of the Gale: rival toadstool web gap stone | wind quick

Hedgehog: hedgehog
Prickly Path: hedgehog stone log
Two of a Kind: hedgehog hedgehog
Evening Stroll: hedgehog toadstool gap | long
Pins and Needles: hedgehog gap gap
Snuffle in the Rain: hedgehog toadstool stone | quick
Hedgehog Highway: hedgehog hedgehog log
Webs and Prickles: hedgehog web web gap
Windswept Spines: hedgehog hedgehog | wind
Queen of Spines: rival hedgehog hedgehog gap toadstool | quick

Big Bud: bud
Many Wings: bud stone gap
Two Big Buds: bud bud
Bud in the Breeze: bud log | wind
Tangled Garden: bud web web
Guarded Bloom: bud hedgehog stone
Rainy Garden: bud toadstool gap | quick
Slim Harvest: bud bud stone log | scarce
Prickly Garden: bud bud hedgehog gap
Queen of the Garden: rival bud bud web hedgehog toadstool | wind

Bear: bear
Sticky Paws: bear stone gap
Bear With Us: bear toadstool log | quick
Honey Thief: bear bear
Bear in the Wind: bear stone | wind
Buds and a Bear: bear bud gap
Bear Webs: bear web web log
Two Hungry Bears: bear bear toadstool | long
Prickly Company: bear hedgehog gap
Queen of the Bears: rival bear bear bud web

Up and Away: | drift
Runaway Hive: stone log | drift
Floating Home: toadstool gap | drift quick
Follow That Hive: gap gap stone | drift
Balloon Weather: log | drift wind
Moving House: bud stone gap | drift
Sticky Landing: web web log | drift
Over the Hedge: hedgehog hedgehog | drift
Drifting Garden: bud web toadstool | drift quick
Queen of the Sky: rival hedgehog bud gap stone | drift wind

Wasp: wasp
Stay Close: wasp wasp stone
Wasps and Gold: wasp gap gap
Rain and Wings: wasp toadstool log | quick
Stormy Stripes: wasp wasp | wind
Bodyguards: wasp wasp wasp gap
Wasps in the Garden: wasp wasp bud web
Bear and Wasps: wasp bear toadstool
Prickles and Stings: wasp wasp hedgehog gap | scarce
Queen of Wasps: rival wasp wasp toadstool bud | drift

Full House: bear wasp hedgehog gap | quick
Storm Garden: bud bud toadstool wasp web | wind quick
Hungry Winter: bear bear wasp stone gap | scarce
Loose Balloon: hedgehog hedgehog wasp web | drift wind
Bramble Maze: gap gap gap hedgehog wasp toadstool
Bears in a Gale: bear bear bud web | wind
Thorns and Thunder: hedgehog hedgehog gap gap bear | quick
Last Light: wasp wasp wasp web web bud | scarce
Thunder Road: bear wasp hedgehog toadstool web | wind quick
The Great Honey Hurry: rival bud bear wasp wasp hedgehog web gap toadstool | wind quick
`;

export const recipes = readRecipes(RECIPES);
export const LEVELS = recipes.length;
/** The honey that a level asks for: always more than the last. */
export const goalOf = (level: number) => FIRST.goal + 10 * (level - 1);

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Lays out one level, which may well be too easy or too hard. */
export function draft(level: number, random: Luck): LaterMeadow {
    if (level === 1) return FIRST;
    const { parts, twists } = recipes[level - 1];
    const many = (part: string) => parts.filter((one) => one === part).length;
    const has = (twist: string) => twists.includes(twist);
    const between = (low: number, high: number) =>
        low + random.next() * (high - low);
    /** How hard it is, from 0 to 1 and a little to either side. */
    const heat = ramp(level, 0, 1, LEVELS) + between(-0.4, 0.5);
    const dial = (from: number, to: number) => from + (to - from) * heat;

    // The hive stays in the middle at first.
    const hive =
        level <= 10 ? FIRST.hive : { x: between(8, 16), y: between(8, 14) };
    const taken = [
        { at: hive, radius: 2.4 },
        { at: { x: hive.x, y: hive.y + 3 }, radius: 1 },
    ];
    /** A free place for something this large, with room to pass beside it. */
    function spot(radius: number, room = 1.6): Point {
        for (let tries = 0; ; tries++) {
            const edge = radius + 1.2;
            const at = {
                x: between(edge, 24 - edge),
                y: between(edge, 24 - edge),
            };
            // Tighter and tighter, should the meadow be full.
            const slack = Math.max(0, room - tries * 0.01);
            if (
                taken.every(
                    (one) =>
                        apart(at, one.at) > radius + one.radius + slack ||
                        tries > 400,
                )
            ) {
                taken.push({ at, radius });
                return at;
            }
        }
    }
    const spots = (part: string, radius: number, room?: number) =>
        Array.from({ length: many(part) }, () => spot(radius, room));
    // The largest first, while there is room.
    const gaps = Array.from({ length: many('gap') }, (): Thing[] =>
        gap(spot(3.5, 0.8), random.next() < 0.5),
    );
    const buds = spots('bud', 2.6, 0.8);
    const logs = spots('log', 2.3);
    const toadstools = spots('toadstool', 1.9);
    const stones = spots('stone', 1.5);
    const still = [...taken];
    const webs = spots('web', 1.8, 0.8);
    const hedgehogs = Array.from({ length: many('hedgehog') }, () => {
        const axis = random.pick(['x', 'y'] as const);
        const across = axis === 'x' ? 'y' : 'x';
        const about = () => ({ x: between(2, 22), y: between(2, 22) });
        let at = about();
        // Not into anything that stands still, nor over the queen as the day begins.
        for (let tries = 0; tries < 80; tries++) {
            if (
                still.every(
                    (one) =>
                        Math.abs(one.at[across] - at[across]) >
                        one.radius * 0.7 + 1.1,
                )
            )
                break;
            at = about();
        }
        const speed = (random.next() < 0.5 ? 1 : -1) * dial(0.06, 0.12);
        return { at, axis, speed: speed || 0.06 };
    });

    const rainEvery = has('quick') ? 180 : has('long') ? 340 : 240;
    const lasts = 20 * Math.round(between(50, 66));
    /** From an edge, and never at the same moment. */
    const visitors = (part: string, first: number) =>
        Array.from({ length: many(part) }, (_, i) => ({
            tick: Math.round(
                first + ((lasts - first) * (i + between(0, 0.5))) / many(part),
            ),
            at: random.pick([
                { x: between(3, 21), y: 2 },
                { x: 2, y: between(3, 21) },
                { x: 22, y: between(3, 21) },
            ]),
        }));
    /** From the edge farthest from the hive, once there is a swarm to steal from. */
    const boss = () => ({
        tick: 100,
        at: { x: between(4, 20), y: hive.y > 11 ? 3 : 21 },
        drones: Math.max(4, Math.round(dial(5, 10))),
        tough: Math.max(80, Math.round(dial(100, 180))),
        bold: Math.max(4, dial(5, 11)),
    });
    const turn = random.next() * 2 * Math.PI;
    const drifts = Math.max(0.02, dial(0.03, 0.08));
    return {
        seed: Math.floor(random.next() * 1e6),
        goal: goalOf(level),
        rainEvery,
        lasts,
        // Luck decides how rich a meadow is, so that there is an easy enough one for any mix.
        blooms: Math.round(between(8, 15) * (has('scarce') ? 1.4 : 1)),
        hive,
        things: [
            ...stones.map((at) => ({ kind: 'stone', at })),
            ...logs.map((at) => ({ kind: 'log', at })),
            ...gaps.flat(),
        ],
        toadstools,
        webs,
        hedgehogs,
        buds,
        bears: visitors('bear', 200),
        tough: Math.max(4, Math.round(dial(5, 12))),
        wasps: visitors('wasp', 120),
        ...(has('wind') && {
            wind: {
                way: random.pick(WAY_NAMES),
                every: Math.round(dial(180, 110)),
            },
        }),
        ...(has('drift') && {
            drift: {
                x: drifts * Math.cos(turn),
                y: drifts * Math.sin(turn),
            },
        }),
        ...(many('rival') && { rival: boss() }),
    };
}

export const maker = createLevelMaker({
    draft,
    judge,
    eases: easeCurve({ from: 0.8, to: 0.4, levels: LEVELS, breather: 0.07 }),
    // Close, so that the levels get harder evenly. Nobody waits for it.
    near: 0.02,
    drafts: 12,
    // Judging takes a phone too long, so `npm run pick:levels` did it.
    picks,
});
/** The rules of a level come from `grow`. */
export const meadowFor = (level: number): LaterMeadow => maker.make(level, 1);
