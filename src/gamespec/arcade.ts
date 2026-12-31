/** Endless levels that keep the score, as arcade games have. */
import { openSave } from './players.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec } from './spec.js';
import { type Player, playOut } from './trials.js';

/**
 * What a level is made from.
 *
 * @plain
 */
export type LevelStart = Readonly<{
    /** 1 for the first. */
    level: number;
    /**
     * For `seed` and `randomFrom`. It goes up by one each level, so `seed - level`
     * is the same for the whole game.
     */
    seed: number;
    /** The counters named in `carries`, as the last level left them. Empty for the first level. */
    carried: Readonly<Record<string, number>>;
}>;

/**
 * A game of levels that go on until one is lost. `spec` makes each level, so a
 * level can be faster, fuller or drawn anew. Winning a level starts the next one.
 *
 * Spread `carried` last into the level's `counters`, so that the score and the
 * lives go on from where they were.
 *
 * @ideas levels that get faster; endless arcade game; lives and score across levels; high score; difficulty curve
 * @example { carries: ['score', 'lives'], score: 'score', spec: ({ level, seed, carried }) => ({ version: 1, seed, arena: { width: 18, height: 26 }, counters: { score: 0, lives: 3, ...carried }, kinds: [{ id: 'hero', radius: 1 }], spawns: [], contacts: [], outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 100 * level } }] }) }
 */
export type Levels = Readonly<{
    /** Makes a level. Every level needs the same kinds, statuses, counters and arena size. */
    spec: (start: LevelStart) => GameSpec;
    /** Counters that go on into the next level. */
    carries: readonly string[];
    /** The counter to keep a best of. */
    score: string;
    /** Lets a new game go on from the farthest camp that was reached. */
    camps?: Camps;
    /** What a level is called, such as `Night Train`. The page shows it beside the number. */
    name?: (level: number) => string | undefined;
}>;

/**
 * Levels where a new game can start once they were reached, so that nobody has to play a
 * hundred levels in one go. With 10 for `every` they are 1, 11, 21 and so on. The page offers
 * the farthest one that was reached. Any other level that was reached can be chosen too, and starts with `carried`.
 *
 * @ideas continue where you left off; checkpoints; a hundred levels
 * @example { every: 10, carried: (level) => ({ score: 0, lives: 3 }) }
 */
export type Camps = Readonly<{
    /** From one camp to the next, a whole number from 1. */
    every: number;
    /** The counters named in `carries`, for a game that starts at a camp or at any other level but the first. */
    carried: (level: number) => Readonly<Record<string, number>>;
}>;

/** The farthest camp up to a level. */
export function campOf({ every }: Camps, level: number): number {
    return level - ((level - 1) % every);
}

/**
 * Keeps track of one game through its levels. It draws nothing and reads no
 * clock, so a page, a bot and a test can all use it.
 */
export function createLevels(
    levels: Levels,
    seed: number,
    /** The level to start at, such as a camp. */
    from = 1,
    /** What it starts with, for a game that goes on from a [saved one](#readlevelstart). */
    kept?: Readonly<Record<string, number>>,
) {
    let level = from;
    let carried: Readonly<Record<string, number>> =
        kept ?? (from > 1 ? levels.camps?.carried(from) ?? {} : {});
    const make = () => levels.spec({ level, seed: seed + level - 1, carried });
    let spec = make();
    return {
        /** The level to play now. */
        spec: (): GameSpec => spec,
        /** What it was made from, for land or scenery that has to match. */
        start: (): LevelStart => ({ level, seed: seed + level - 1, carried }),
        /** Its number, from 1. */
        level: () => level,
        /** Takes the last snapshot of a level. Returns whether there is a next one, which `spec` then gives. */
        finish({ status, counters }: GameSnapshot): boolean {
            if (status !== 'won') return false;
            carried = Object.fromEntries(
                levels.carries.map((name) => [name, counters[name]]),
            );
            level++;
            spec = make();
            return true;
        },
    };
}

/**
 * Reads the `start()` of a level that [createSavedGame](#createsavedgame) kept. `undefined` means
 * that there is none, or one that these levels can't go on from. To go on from a `start`, use
 * `createLevels(levels, start.seed - start.level + 1, start.level, start.carried)`.
 *
 * The scaffold does all of this for a game with `levels`.
 *
 * @ideas continue a saved game; resume later with the same score and lives
 */
export function readLevelStart(
    { carries }: Pick<Levels, 'carries'>,
    record: unknown,
): LevelStart | undefined {
    const { level, seed, carried } = (record ?? {}) as Partial<LevelStart>;
    if (!Number.isInteger(level) || !Number.isInteger(seed)) return undefined;
    const start = { level: Number(level), seed: Number(seed) };
    const all = carries.map((name) => [name, carried?.[name]] as const);
    if (start.level < 1 || !all.every(([, value]) => Number.isFinite(value)))
        return undefined;
    return {
        ...start,
        carried: Object.fromEntries(all) as Record<string, number>,
    };
}

/**
 * How far one game got.
 *
 * @plain
 */
export type Played = Readonly<{
    /** The level it was lost in. */
    level: number;
    /** The score then. */
    score: number;
    /** Whether that level never ended, which is a mistake in the game. */
    stuck: boolean;
}>;

/**
 * Plays whole games without a screen, one for each seed, and says how far each
 * one got. Compare a good player with one that does nothing to see whether the
 * levels get harder at the right pace.
 *
 * @ideas tune how fast levels get harder; test that every level can be won
 */
export function playLevels(
    levels: Levels,
    /** Makes a new player for each level, which it gets the number of. One that learns can start afresh at 1. */
    player: (level: number) => Player,
    /** Games to play. */
    seeds: number,
    /** Where to stop a player that never loses. */
    most = 30,
): Played[] {
    return Array.from({ length: seeds }, (_, i) => {
        // Far apart, because each level adds one to it.
        const game = createLevels(levels, (i + 1) * 1000);
        for (;;) {
            const { result, end } = playOut(game.spec(), player(game.level()));
            const score = end.counters[levels.score];
            const level = game.level();
            if (result !== 'won' || level >= most)
                return { level, score, stuck: result === 'stuck' };
            game.finish(end);
        }
    });
}

/**
 * Keeps the best score of whoever plays, under a name that no other game uses. Each
 * [player](#readplayers) on the device has their own.
 * Where a page may not store anything, it lasts until the page closes. With
 * `lowest`, less is better, as it is for a time.
 *
 * @ideas high score; personal best; best time
 */
export function createBest(name: string, lowest = false) {
    const save = openSave('best', name);
    const read = () => Number(save.read()) || 0;
    return {
        /** The best so far, or 0. */
        read: () => read(),
        /** Keeps `score` if it beats the best or is the first above 0, and returns whether it did. */
        offer(score: number): boolean {
            const best = read();
            const beats = lowest && best > 0 ? score < best : score > best;
            if (beats) save.write(String(score));
            return beats;
        },
    };
}
