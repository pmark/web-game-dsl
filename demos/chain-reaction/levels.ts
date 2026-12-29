/**
 * A hundred levels. Each line of `RECIPES` says what drifts in one, and `draft` lays it
 * out by luck. The maker keeps the draft that is as hard as its place in the list asks for.
 */
import {
    type Judged,
    type Luck,
    createLevelMaker,
    easeCurve,
    ramp,
    readRecipes,
} from '../../src/gamespec/levelMaker';
import type { Point } from '../../src/gamespec/spec';
import { playOut } from '../../src/gamespec/trials';
import { picks } from './picks';
import { casual, patient } from './players';
import { ARENA, type Sea, type Thing, rules } from './spec';

/**
 * `Name: things | twists`. Every ten levels something new comes along, first nearly by
 * itself, and then together with what is known. One `rocket` in a line is a third of a
 * crew of them, and a `rock`, `duck`, `cloud`, `pool` or `gold` is one. Kegs fill the rest.
 */
export const RECIPES = `
One Match: | curl
Wait for It:
Hold Still: | calm
Green Splash: slime
Little Pops: mini mini
All Together: | gather
Passing By: | lanes
Slime Time: slime slime slime
Crumbs: mini mini slime | calm
Party's Over: slime mini | scatter

Sparkle: sparkler | calm
Six Ways: sparkler sparkler
Star Shower: sparkler sparkler sparkler
Sticky Stars: sparkler slime slime
Two Tries: | two
Spark Lanes: sparkler sparkler | lanes
Glitter: mini mini sparkler
Fast Friends: slime | rush
Snowglobe: sparkler sparkler mini | gather
Grand Sparkle: sparkler sparkler sparkler slime | scatter

Lift Off: rocket | calm
Up and Away: rocket rocket
Rocket Row: rocket rocket | lanes
Slime Launch: rocket slime slime
Night Sky: rocket sparkler sparkler
Double Launch: rocket rocket | two
Pocket Rockets: rocket mini mini
Meteor Rush: rocket rocket | rush
Countdown: rocket sparkler | short
Space Party: rocket rocket sparkler slime | gather

Slow Burn: tar | calm
Black Gold: tar tar
Patience: tar tar tar | calm
Come to Me: tar tar slime
Tar and Feathers: tar sparkler mini
Two Slow: tar tar | two
Hot Lanes: tar rocket | lanes
Long Night: tar tar tar slime
Boiling Over: tar slime sparkler | rush
Midnight Oil: tar tar rocket sparkler | scatter

Treasure: gold gold | calm
Twin Treasure: gold gold gold | two
Rocky Shore: rock rock
Gold Rush: gold gold sparkler | rush
Between Rocks: rock rock rock slime
Pirate Haul: gold gold gold rocket | two
Harbor Wall: rock rock tar tar
Lost Coins: gold gold mini mini sparkler
Rock Stars: rock rock sparkler sparkler | gather
Captain's Chest: gold gold gold rock rocket tar | two

Purple Pull: magnet | calm
Tug of War: magnet magnet
Magnetic Slime: magnet slime slime
Pulled Apart: magnet magnet | scatter
Iron Rockets: magnet rocket rocket
Gold Magnet: magnet magnet gold gold
Tar Pit: magnet tar tar
Small Attraction: magnet mini mini | lanes
Pole to Pole: magnet magnet rock rock | two
Heart of Iron: magnet magnet sparkler tar | rush

Mind the Duck: duck | calm
Duck Crossing: duck | lanes
Quack Attack: duck slime slime
Two Little Ducks: duck duck
Sitting Ducks: duck duck sparkler | calm
Rubber Rocket: duck rocket rocket
Golden Goose: duck gold gold gold | two
Duck and Cover: duck rock rock mini
Lucky Duck: duck magnet tar | gather
Three Little Ducks: duck duck duck sparkler | two

April Shower: cloud
Rain Dance: cloud sparkler sparkler
Two Clouds: cloud cloud slime
Dry Powder: cloud rocket rocket | lanes
Silver Lining: cloud gold gold gold | two
Lovely Weather: cloud duck
Stormy Rocks: cloud cloud rock rock tar
Wet Slime: cloud slime slime slime | rush
Break in the Clouds: cloud cloud magnet | gather
Thunderstorm: cloud cloud sparkler rocket tar | two

Round and Round: pool
Big Bang: boomer | calm
Bathtub: pool duck
Drum Roll: boomer boomer mini mini
Whirling Stars: pool sparkler sparkler
Heavy Load: boomer tar rock rock
Treasure Swirl: pool gold gold gold | two
Big and Small: boomer mini mini cloud
Spin Cycle: pool pool slime magnet
Maelstrom: pool boomer rocket sparkler | rush

Peekaboo: diver diver
Deep Breath: diver diver diver tar
Submarine Party: diver diver slime sparkler
Hide and Seek: diver diver cloud
Diving Ducks: diver diver duck duck rocket
Sunken Gold: diver diver gold gold gold | two
Whale of a Time: diver boomer pool
Rain and Rockets: diver cloud cloud rocket rocket | rush
Everybody Swim: diver duck magnet boomer tar | gather
The Last Match: diver sparkler rocket boomer magnet cloud duck pool
`;

export const recipes = readRecipes(RECIPES);
export const LEVELS = recipes.length;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const { width, height } = ARENA;

/** Pieces in a third of a crew, or one of something in the way. */
const CREW: Partial<Record<Thing, number>> = {
    slime: 2,
    mini: 5,
    sparkler: 2,
    tar: 2,
    rocket: 2,
    magnet: 2,
    boomer: 2,
    diver: 4,
};
/** What has a place of its own. */
const SIZE: Partial<Record<Thing, number>> = {
    rock: 1.3,
    pool: 3.4,
    cloud: 2.5,
    duck: 0.8,
};

/**
 * The first level teaches without words. Nothing drifts, a hand shows where to
 * tap, and the kegs lie in a curl, so one tap in most places sets them all off
 * one after another.
 */
function curl(): Sea {
    const middle = { x: width / 2, y: height / 2 };
    const things: { kind: Thing; at: Point }[] = [];
    let turn = 0;
    while (turn < 14.2) {
        const far = turn * 0.74;
        things.push({
            kind: 'keg',
            at: {
                x: middle.x + Math.cos(turn) * far * 0.78,
                y: middle.y + Math.sin(turn) * far * 1.08,
            },
        });
        // Near enough for each fire to reach the next keg.
        turn += 1.9 / Math.hypot(far, 0.74);
    }
    return {
        goal: things.length - 4,
        gold: false,
        matches: 1,
        fuse: 20,
        things,
        water: 0,
        hand: { x: middle.x + 1, y: middle.y + 1.2 },
    };
}

/** Lays out one level, which may well be too easy, too hard or impossible. */
export function draft(level: number, random: Luck): Sea {
    const { parts, twists } = recipes[level - 1];
    const has = (twist: string) => twists.includes(twist);
    if (has('curl')) return curl();
    const between = (low: number, high: number) =>
        low + random.next() * (high - low);
    const middle = {
        x: width / 2 + between(-3, 3),
        y: height / 2 + between(-4, 4),
    };
    const meets = between(70, 130);
    const quick = has('rush') ? 1.8 : 1;
    const away = (at: Point, speed: number, way: number) => ({
        x: Math.cos(way) * speed,
        y: Math.sin(way) * speed,
    });

    /** Where one starts and which way it drifts, as the twist has it. */
    function place(kind: Thing) {
        const at = {
            x: between(1.1, width - 1.1),
            y: between(1.1, height - 1.1),
        };
        const speed = between(0.07, 0.15) * quick;
        if (has('calm')) return { kind, at };
        if (has('lanes')) {
            const lane = Math.floor(random.next() * 8);
            const pace = (0.07 + ((lane * 5) % 8) * 0.012) * quick;
            const y = 2 + lane * 2.85 + between(-0.4, 0.4);
            const velocity = { x: lane % 2 ? pace : -pace, y: 0 };
            return { kind, at: { x: at.x, y }, velocity };
        }
        if (has('gather')) {
            const time = meets * between(0.85, 1.15);
            const velocity = {
                x: (middle.x + between(-1.5, 1.5) - at.x) / time,
                y: (middle.y + between(-1.5, 1.5) - at.y) / time,
            };
            return { kind, at, velocity };
        }
        if (has('scatter')) {
            const way = between(0, Math.PI * 2);
            const far = between(0.5, 4.5);
            const start = {
                x: middle.x + Math.cos(way) * far,
                y: middle.y + Math.sin(way) * far,
            };
            return {
                kind,
                at: start,
                velocity: away(start, far * between(0.018, 0.026), way),
            };
        }
        return { kind, at, velocity: away(at, speed, between(0, Math.PI * 2)) };
    }

    const solid: { at: Point; far: number }[] = [];
    const things: Sea['things'][number][] = [];
    for (const kind of parts as Thing[]) {
        const size = SIZE[kind];
        if (size === undefined) continue;
        let at = middle;
        for (let tries = 0; tries < 60; tries++) {
            const room = size + 0.1;
            at = {
                x: between(room, width - room),
                y: between(room, height - room),
            };
            if (solid.every((one) => gap(one.at, at) > one.far + size)) break;
        }
        if (kind !== 'cloud') solid.push({ at, far: size });
        const drifts = kind === 'cloud' || (kind === 'duck' && !has('calm'));
        const velocity = away(
            at,
            kind === 'cloud' ? 0.05 : 0.07,
            between(0, Math.PI * 2),
        );
        things.push({ kind, at, ...(drifts && { velocity }) });
    }
    const rocks = things.filter(({ kind }) => kind === 'rock');
    const ducks = things.filter(({ kind }) => kind === 'duck');
    function add(kind: Thing) {
        for (let tries = 0; tries < 40; tries++) {
            const one = place(kind);
            const { x, y } = one.at;
            if (x < 1 || x > width - 1 || y < 1 || y > height - 1) continue;
            if (rocks.some(({ at }) => gap(at, one.at) < 2.2)) continue;
            if (ducks.some(({ at }) => gap(at, one.at) < 1.6)) continue;
            things.push(one);
            return;
        }
    }
    let crew = 0;
    for (const kind of parts as Thing[]) {
        if (SIZE[kind] !== undefined) continue;
        const many = CREW[kind] ?? 1;
        for (let i = 0; i < many; i++) add(kind);
        crew += kind === 'mini' ? many * 0.6 : many;
    }
    const full = Math.round(between(27, 34));
    for (; crew < full; crew++) add('keg');

    const goldens = things.filter(({ kind }) => kind === 'gold').length;
    const count = things.reduce(
        (sum, { kind }) =>
            sum + (SIZE[kind] !== undefined ? 0 : kind === 'slime' ? 3 : 1),
        0,
    );
    /** The part that has to go off. Its luck is wide, so that the maker can choose. */
    const crowded = has('gather') || has('scatter') || has('two') ? 1.35 : 1;
    const part = Math.min(
        0.9,
        ramp(level, 0.2, 0.5, LEVELS) * crowded * between(0.5, 1.6),
    );
    return {
        goal: goldens || Math.max(5, Math.round(count * part)),
        gold: goldens > 0,
        matches: has('two') ? 2 : 1,
        fuse: has('short') ? 10 : 20,
        things,
        water: Math.floor((level - 1) / 10),
    };
}

/** Longer than any level takes. */
const MOST = 1000;
/** Tries that a level gets from casual players. */
const TRIES = 24;

/**
 * How easy a level is: the part of casual players who win it. Nothing if somebody who
 * waits for the right moment can't.
 */
export function judge(sea: Sea): Judged | undefined {
    const spec = rules(sea);
    const wins = (wants: number) =>
        playOut(spec, patient(0, wants), MOST).result === 'won';
    if (![1.5, 1.2, 0.9].some(wins)) return undefined;
    let won = 0;
    for (let seed = 1; seed <= TRIES; seed++)
        if (playOut(spec, casual(seed), MOST).result === 'won') won++;
    // Nobody but the patient one won it: that is hard, but not impossible.
    return { ease: Math.max(0.5, won) / TRIES };
}

const curve = easeCurve({ from: 0.9, to: 0.15, levels: LEVELS });

export const maker = createLevelMaker<Sea>({
    draft,
    judge,
    // Whatever is new gets a level to be tried in.
    eases: (level) =>
        level % 10 === 1 ? Math.max(0.7, curve(level)) : curve(level),
    drafts: 30,
    near: 0.04,
    picks,
});

/** What drifts in a level. It is the same for everyone, so that it can be learned. */
export const seaAt = (level: number) => maker.make(level, 1);

/** What a level is called. */
export const called = (level: number) => recipes[level - 1]?.name;

/** The rules of level 1, 2 and so on, or nothing after the last. */
export const specOf = (level: number) =>
    level <= LEVELS ? rules(seaAt(level)) : undefined;
