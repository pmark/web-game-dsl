/**
 * Makes as many levels as a game wants, each harder than the last. The game draws
 * levels at random and judges how easy each one is. The maker throws out those that
 * can't be won and keeps the one that is as easy as its place in the game asks for.
 */
import { randomFrom } from './random.js';

/** Work that pauses now and then, so that a page can do it a little at a time. */
export type Slowly<T> = Generator<void, T, void>;

/** Does slow work all at once. */
export function atOnce<T>(work: Slowly<T>): T {
    for (;;) {
        const { done, value } = work.next();
        if (done) return value as T;
    }
}

/**
 * What one level is put together from.
 *
 * @plain
 */
export type Recipe = Readonly<{
    /** What players call the level. */
    name: string;
    /** The things in it, in order. The game knows what each word means. */
    parts: readonly string[];
    /** What is special about it, such as `rush`. */
    twists: readonly string[];
}>;

/**
 * Reads a list of levels, one in each line: a name, a colon, the parts, and after a bar
 * the twists. Empty lines are left out. Writing a hundred lines takes minutes, and it
 * decides when each new thing arrives, what it is mixed with and where the rests are.
 *
 * @ideas a hundred levels; name every level; bring in a new obstacle every few levels
 */
export function readRecipes(text: string): Recipe[] {
    return text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line)
        .map((line) => {
            const [, name, parts, twists = ''] =
                /^([^:|]+):([^|]*)(?:\|(.*))?$/.exec(line) ?? [];
            if (!name)
                throw new Error(
                    `A level needs "Name: part part | twist", not "${line}"`,
                );
            const words = (list: string) => list.split(/\s+/).filter(Boolean);
            return {
                name: name.trim(),
                parts: words(parts),
                twists: words(twists),
            };
        });
}

/**
 * A number that goes evenly from `from` in level 1 to `to` in level `levels`, and stays there.
 *
 * @ideas faster every level; difficulty curve
 */
export function ramp(
    level: number,
    from: number,
    to: number,
    levels = 100,
): number {
    const part = (level - 1) / Math.max(1, levels - 1);
    return from + (to - from) * Math.min(1, Math.max(0, part));
}

/**
 * How easy each level should be, from 1 for no trouble at all down to 0.
 *
 * @plain
 */
export type EaseCurve = Readonly<{
    /** For level 1. */
    from: number;
    /** For the last level, and every one after it. */
    to: number;
    /** How many levels it takes to get there. 100 by default. */
    levels?: number;
    /** Levels in a chapter. Each chapter starts a little easier than the last one ended. 10 by default. */
    chapter?: number;
    /** How much easier a chapter starts, and how much harder it ends, as a part of the ease. 0.1 by default. */
    breather?: number;
}>;

/**
 * Gives the ease that a level should have. It falls fast at first and then ever more
 * slowly, so that no two levels in a row are far apart.
 *
 * @ideas difficulty curve; breathers between hard levels
 */
export function easeCurve({
    from,
    to,
    levels = 100,
    chapter = 10,
    breather = 0.1,
}: EaseCurve) {
    return (level: number) => {
        const at = Math.min(level, levels);
        const all = from * (to / from) ** ((at - 1) / Math.max(1, levels - 1));
        const inside = ((level - 1) % chapter) / Math.max(1, chapter - 1);
        return Math.min(1, all * (1 + breather * (1 - 2 * inside)));
    };
}

/**
 * What the game found out about a draft.
 *
 * @plain
 */
export type Judged<Proof = unknown> = Readonly<{
    /** From 1 for no trouble at all down to 0. It has to be the same each time for the same draft. */
    ease: number;
    /** Anything else that is wrong with it, from 0. It counts like being that far from the right ease. */
    faults?: number;
    /** Kept for `proven`, so that nothing has to be worked out twice. */
    proof?: Proof;
}>;

/**
 * Which draft a level uses, found ahead of time.
 *
 * @plain
 */
export type Pick = Readonly<{
    /** The number of the draft. */
    pick: number;
    /** Its ease, to notice when the rules have changed since. */
    ease: number;
}>;

type Later<T> = T | Slowly<T>;
/** What [randomFrom](#randomfrom) gives. */
export type Luck = ReturnType<typeof randomFrom>;

/**
 * What a game tells the maker. `Made` is any plain data that the game turns into rules.
 *
 * @plain
 */
export type LevelMakerOptions<Made, Proof = unknown> = Readonly<{
    /** Draws a level at random. Use only `random` for luck. It may well be impossible. */
    draft: (level: number, random: Luck) => Made;
    /**
     * Says how easy a draft is, or nothing if it can't be won, which an `ease` of 0 also says. A search can work that out, as
     * [createCrossing](#createcrossing) does, or let bots play it and take the part of
     * the runs that they win. A generator that yields can do it a little at a time.
     */
    judge: (
        made: Made,
        level: number,
    ) => Judged<Proof> | undefined | Slowly<Judged<Proof> | undefined>;
    /** A last word on a draft that would be kept: a bot plays it by the real rules, and has to win. */
    proven?: (
        made: Made,
        level: number,
        proof?: Proof,
    ) => boolean | Slowly<boolean>;
    /** The ease that a level should have. See [easeCurve](#easecurve). */
    eases: (level: number) => number;
    /** Drafts that can be won to look at before the best is kept, if none is near enough. 8 by default. */
    drafts?: number;
    /** A draft whose ease is this near is taken at once. 0.08 by default. */
    near?: number;
    /** Drafts found ahead of time, for level 1 and up. Then `make` judges nothing and ignores the seed in these levels. */
    picks?: readonly Pick[];
}>;

/** Where hardly any draft can be won, it looks at this many times as many. */
const TRIES = 4;
/** Drafts without a winner after which the game must be at fault. */
const HOPELESS = 400;
/** Milliseconds at a time that a page thinks ahead, so that no frame waits long for it. */
const SLICE = 3;
/** The seed of the levels in `picks`, which are the same for everyone. */
const PICKED = 1;

function* done<T>(work: Later<T>): Slowly<T> {
    const slow = work as Partial<Slowly<T>> | undefined;
    return typeof slow?.next === 'function'
        ? yield* work as Slowly<T>
        : (work as T);
}

/**
 * Makes endless levels that can all be won and get harder at the pace you choose.
 *
 * The game brings three functions: `draft` draws a level, `judge` says how easy it is
 * and `eases` how easy it should be. With `proven`, a bot wins each level before
 * anybody sees it. If judging is slow, find the levels ahead of time with `pick`, keep
 * them in a file and give them as `picks`.
 *
 * @ideas a hundred levels; endless levels; procedural levels; every level can be won; difficulty that rises evenly
 */
export function createLevelMaker<Made, Proof = unknown>(
    options: LevelMakerOptions<Made, Proof>,
) {
    const {
        judge,
        proven,
        eases,
        drafts = 8,
        near = 0.08,
        picks = [],
    } = options;
    const draw = (level: number, seed: number, n: number) =>
        options.draft(level, randomFrom(seed, 'level', level, n));

    function* search(level: number, seed: number) {
        let best: (Pick & { made: Made; miss: number }) | undefined;
        let winnable = 0;
        for (let n = 0; n < HOPELESS; n++) {
            const made = draw(level, seed, n);
            const about = yield* done(judge(made, level));
            if (about && about.ease > 0) {
                winnable++;
                const { ease, faults = 0, proof } = about;
                const miss = Math.abs(ease - eases(level)) + faults;
                if (
                    (!best || miss < best.miss) &&
                    (!proven || (yield* done(proven(made, level, proof))))
                )
                    best = { made, miss, pick: n, ease };
            }
            if (
                best &&
                (best.miss < near || winnable >= drafts || n >= TRIES * drafts)
            )
                return best;
            yield;
        }
        throw new Error(
            `None of ${HOPELESS} drafts of level ${level} can be won`,
        );
    }

    type Found = ReturnType<typeof search> extends Slowly<infer T> ? T : never;
    /** The level that is being thought up, and what came of it once it is there. */
    let next:
        | { level: number; seed: number; work: Slowly<Found>; found?: Found }
        | undefined;

    return {
        /** The level to play. The same level and seed always give the same one. */
        make(level: number, seed: number): Made {
            const pick = picks[level - 1];
            if (pick) return draw(level, PICKED, pick.pick);
            const mine =
                next?.level === level && next.seed === seed ? next : undefined;
            if (mine) next = undefined;
            return (mine?.found ?? atOnce(mine?.work ?? search(level, seed)))
                .made;
        },
        /**
         * Thinks up a level a little at a time, while another one is played, so that `make`
         * then has it at once. For a page. It only remembers the last one asked for.
         */
        ahead(level: number, seed: number) {
            if (picks[level - 1]) return;
            const mine: NonNullable<typeof next> = {
                level,
                seed,
                work: search(level, seed),
            };
            next = mine;
            const go = () => {
                if (next !== mine) return;
                const until = performance.now() + SLICE;
                try {
                    while (performance.now() < until) {
                        const step = mine.work.next();
                        if (!step.done) continue;
                        mine.found = step.value;
                        return;
                    }
                } catch {
                    // `make` looks again, and says what is wrong to whoever asked for the level.
                    next = undefined;
                    return;
                }
                setTimeout(go, 16);
            };
            // Not in the first moments, which are the busiest.
            setTimeout(go, 700);
        },
        /**
         * Finds the draft for a level ahead of time, to keep in a file for `picks`, which is
         * for the seed 1. With another seed it says what `make` would choose.
         */
        pick(level: number, seed = PICKED): Pick {
            const { pick, ease } = atOnce(search(level, seed));
            return { pick, ease };
        },
        /**
         * The levels whose pick is out of date, because its draft now has another ease or
         * can't be won. A test should expect none, up to `levels`.
         */
        stale(levels = picks.length): number[] {
            return Array.from({ length: levels }, (_, i) => i + 1).filter(
                (level) => {
                    const pick = picks[level - 1];
                    if (!pick) return true;
                    const made = draw(level, PICKED, pick.pick);
                    const about = atOnce(done(judge(made, level)));
                    return (
                        !about?.ease || Math.abs(about.ease - pick.ease) > 1e-6
                    );
                },
            );
        },
    };
}
