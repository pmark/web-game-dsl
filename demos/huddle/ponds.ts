/**
 * A hundred ponds. Each line of `RECIPES` says what is on one, and `draft` lays it out
 * by luck. The maker keeps the draft that is as hard as its place in the list asks for.
 */
import {
    type Luck,
    createLevelMaker,
    easeCurve,
    readRecipes,
} from '../../src/gamespec/levelMaker';
import type { Point } from '../../src/gamespec/spec';
import { judge } from './judge';
import { picks } from './picks';
import {
    type Goal,
    HEIGHT,
    type Pond,
    SIZES,
    START_AT,
    WAYS,
    WIDTH,
} from './spec';

/**
 * `Name: things | twists`. Every ten levels something new comes along, first by itself,
 * and then together with what is known. `melt` and `gold` ask for something else than warmth.
 */
export const RECIPES = `
First Snuggle:
Two by Two:
Snowed In: ice
Melting Day: melt ice ice ice
Shovel School: | rush
Little Ones: | tiny
Cold Corner: ice ice
Gold Fever: gold
Slippery Slope: | slick
Big Freeze: ice ice | snap

Boulder Bay: rock
Stepping Stones: rock rock rock
Between the Rocks: rock rock ice
Rock Melt: melt rock ice ice ice
Rolling Home: rock rock | slick
Pebble Party: rock rock rock | tiny
Hard Place: rock rock ice | rush
Gold Rock: gold rock rock
Stone Cold: rock rock ice | snap
Avalanche: rock rock rock ice ice | rush

Campfire: fire ice ice
Bring the Ice: melt fire ice ice ice
Marshmallows: fire | tiny
Hot Rocks: fire rock rock ice
Two Fires: melt fire fire ice ice ice ice
Warm Hands: fire ice ice | snap
Ember Slide: fire rock | slick
Golden Glow: gold fire ice
Crowded Camp: fire rock rock | rush
Last Log: melt fire rock rock ice ice ice ice | snap

Thin Ice: hole
Mind the Gap: hole hole
Hole in One: gold hole
Wet Feet: hole fire
Pond Life: hole hole rock
Deep Melt: melt hole fire ice ice ice
Skating Lesson: hole hole | slick
Cold Splash: hole rock rock | tiny
Slush Hour: hole hole ice | rush
Fishing Trip: hole hole hole | snap

Waddle: penguin
Belly Slide: penguin | slick
Penguin Crossing: penguin rock rock
Special Delivery: melt penguin fire ice ice ice
Two Penguins: penguin penguin
Penguin Gold: gold penguin
Flippers and Fire: penguin fire hole
Rush Waddle: penguin penguin | rush
Tiny Trouble: penguin hole | tiny
March of the Penguins: penguin penguin rock ice ice | snap

First Breeze: | wind
Tailwind: rock | wind
Windy Camp: fire ice ice | wind
Blown Away: hole | wind slick
Gust and Gold: gold rock | wind
Whistling Holes: hole hole | wind
Drifting Down: penguin | wind
Wind Melt: melt fire rock ice ice ice ice | wind
Flurry: rock rock | wind tiny
Gale: hole rock penguin ice | wind rush

Rainbow Puff: | wild
Any Friend: rock rock | wild
Color Splash: hole hole | wild rush
Rainbow Gold: gold penguin | wild
Lucky Breeze: ice | wild wind
Prism Melt: melt rock ice ice ice ice | wild
Rainbow Slide: penguin rock | wild slick
Wild Camp: fire hole ice | wild snap
Mixed Company: hole penguin | wild slick
Over the Rainbow: gold hole rock rock ice | wild snap

Frost Imp: imp
Shoo: imp rock
Imp and Fire: imp fire ice
Chilly Giggles: imp | rush
Sneaky Imp: melt imp fire ice ice ice
Imp on Ice: imp | slick
Golden Guard: gold imp fire
Imp and Penguin: imp penguin rock
Tickle Attack: imp hole | wild
Two Imps: imp imp fire rock

Big Friends: | giants
Heavy Weather: rock | giants wind
Giant Steps: penguin rock | giants
Deep Sleepers: hole hole fire | giants snap
Slow Thaw: melt imp fire rock ice ice ice ice | giants
Giant Gold: gold hole penguin imp | giants snap
Rockslide: rock rock rock imp | giants slick
Crowded House: penguin penguin fire | giants rush
Night Watch: imp hole ice | giants wild
Heavyweights: imp penguin rock ice ice | giants snap

Whiteout: rock hole ice | wind snap
Imp Parade: imp imp penguin | wild
Frozen Maze: rock rock rock rock hole | rush
Polar Melt: melt imp penguin fire ice ice ice ice | wind
Black Ice: hole hole rock penguin | slick snap
Storm Riders: penguin penguin imp | wind wild
Midwinter Gold: gold imp hole rock ice | wind
Long Night: imp hole fire rock ice ice | snap rush
Eye of the Storm: imp imp hole penguin rock | wind slick
The Great Huddle: imp penguin hole rock fire ice ice | wind wild snap rush
`;

export const recipes = readRecipes(RECIPES);
export const LEVELS = recipes.length;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Lays out one level, which may well be too easy or too hard. */
export function draft(level: number, random: Luck): Pond {
    const { parts, twists } = recipes[level - 1];
    const many = (part: string) => parts.filter((one) => one === part).length;
    const has = (twist: string) => twists.includes(twist);
    const between = (low: number, high: number) =>
        low + random.next() * (high - low);
    const goal: Goal = many('melt') ? 'melt' : many('gold') ? 'gold' : 'warm';
    /** How hard it is, from 0 to 1 and a little to either side. */
    const heat = Math.min(
        1.5,
        Math.max(0, (level - 1) / (LEVELS - 1) + between(-0.35, 0.7)),
    );
    const dial = (from: number, to: number) => from + (to - from) * heat;
    /** Ticks between newcomers, but never so few that they bury the pond. */
    const pause = (from: number, to: number) =>
        Math.max(0.75 * to, dial(from, to));

    // Nothing starts on top of anything else, or where the shovel is.
    const taken: { at: Point; radius: number }[] = [
        { at: START_AT, radius: 2.6 },
    ];
    /** A free place for something this large, with room to pass beside it. */
    function spot(radius: number, room: number, edge = radius + 0.3): Point {
        for (let tries = 0; ; tries++) {
            const at = {
                x: between(edge, WIDTH - edge),
                y: between(edge, HEIGHT - edge),
            };
            // Tighter and tighter, should the pond be full.
            const slack = Math.max(0, room - tries * 0.02);
            if (
                taken.every(
                    (one) =>
                        gap(at, one.at) > radius + one.radius + slack ||
                        tries > 400,
                )
            ) {
                taken.push({ at, radius });
                return at;
            }
        }
    }
    const spots = (part: string, radius: number, room: number, edge?: number) =>
        Array.from({ length: many(part) }, () => spot(radius, room, edge));
    const fires = spots('fire', 1, 3, 3.5);
    const rocks = spots('rock', 1.25, 2.6, 3.4);
    // A puff that a hole chills and a fire warms at once would never settle.
    const holes = spots('hole', 1.6, 1.4, 3).map((at) => {
        let hole = at;
        for (let tries = 0; tries < 200; tries++) {
            if (fires.every((fire) => gap(hole, fire) > 5.2)) break;
            taken.splice(
                taken.findIndex((one) => one.at === hole),
                1,
            );
            hole = spot(1.6, 1.4, 3);
        }
        return hole;
    });
    const penguins = Array.from({ length: many('penguin') }, () => {
        const axis = random.pick(['x', 'y'] as const);
        // Not into anything that stands still.
        const still = [...fires, ...rocks];
        let at = spot(1, 0.5);
        const across = axis === 'x' ? 'y' : 'x';
        for (let tries = 0; tries < 60; tries++) {
            if (still.every((one) => Math.abs(one[across] - at[across]) > 2.3))
                break;
            taken.pop();
            at = spot(1, 0.5);
        }
        return {
            at,
            axis,
            speed: (random.next() < 0.5 ? 1 : -1) * dial(0.1, 0.18),
        };
    });
    const imps = spots('imp', 0.8, 2);
    const ice = spots('ice', 0.85, 0.6, 2.5);

    const sizes = has('tiny')
        ? [1, 1, 1, 1, 1, 1, 1, 1]
        : has('giants')
          ? [2, 2, 3, 3, 3, 2, 4]
          : [1, 1, 1, 2, 2, 1, 2, 3];
    const puffs = sizes.map((size, i) => {
        const at = spot(SIZES[size - 1], 0.4);
        // Some still slide, so the pond is alive from the start.
        if (i % 3) return { size, at };
        const turn = random.next() * 2 * Math.PI;
        return {
            size,
            at,
            velocity: { x: 0.25 * Math.cos(turn), y: 0.25 * Math.sin(turn) },
        };
    });

    // More of them are large later on, so fewer match.
    const pace = has('rush') ? 0.7 : 1;
    const every = has('tiny')
        ? [pause(22, 15), 0, 0]
        : has('giants')
          ? [0, pause(60, 42), pause(90, 60)]
          : [pause(36, 34), pause(90, 42), pause(240, 60)];
    const needs = {
        warm: 10 * Math.round(dial(8, 36) * (has('rush') ? 1.6 : 1)),
        melt: many('ice') + Math.round(dial(0, 5)),
        gold: heat > 0.75 || has('giants') ? 2 : 1,
    }[goal];
    return {
        seed: Math.floor(random.next() * 1e6),
        goal,
        needs,
        every: every.map((ticks) => Math.round(ticks * pace)),
        warm: Math.round(
            Math.max(
                90,
                dial(320, 130) * (has('snap') || has('rush') ? 0.75 : 1),
            ),
        ),
        friction: has('slick') ? 0.014 : 0.028,
        puffs,
        ice,
        rocks,
        holes,
        fires,
        penguins,
        imps,
        ...(has('wind') && {
            wind: {
                way: random.pick(WAYS),
                every: Math.round(dial(240, 150)),
            },
        }),
        ...(has('wild') && { wild: Math.round(dial(150, 260)) }),
    };
}

export const maker = createLevelMaker({
    draft,
    judge,
    eases: easeCurve({ from: 0.93, to: 0.36, levels: LEVELS, breather: 0.07 }),
    // Close, so that the levels get harder evenly. Nobody waits for it.
    near: 0.025,
    drafts: 10,
    // Judging takes a phone too long, so `npm run pick:levels` did it.
    picks,
});
export const pondFor = (level: number): Pond => maker.make(level, 1);
