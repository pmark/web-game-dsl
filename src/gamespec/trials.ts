/**
 * Plays a game many times without a screen, to learn whether it can be won,
 * how often, and whether a run ever fails to end.
 */
import {
    type GameSnapshot,
    type Order,
    createSimulation,
} from './simulation.js';
import type { GameSpec, Point } from './spec.js';

/**
 * Plays in place of a person. It gets the snapshot before each tick and
 * answers where to point, or nothing to leave the pointer where it is. It
 * gives orders with `order`, and asks `can` whether one would work now.
 *
 * @plain
 */
export type Player = (
    now: GameSnapshot,
    order: (order: Order) => void,
    can: (order: Order) => boolean,
) => Point | undefined;

/**
 * How one run went.
 *
 * @plain
 */
export type Run = Readonly<{
    /** `won`, `lost`, or `stuck` when it was still going after the most ticks allowed. */
    result: 'won' | 'lost' | 'stuck';
    /** How many ticks it took. */
    ticks: number;
    /** The last snapshot, for its counters and who was left. */
    end: GameSnapshot;
}>;

/**
 * How many runs of a game went.
 *
 * @plain
 */
export type Trials = Readonly<{
    /** One for each seed, in the same order. */
    runs: readonly Run[];
    /** How many were won. */
    won: number;
    /** How many were lost. */
    lost: number;
    /** How many never ended. Any at all is a mistake in most games. */
    stuck: number;
    /** The middle length of a run, in ticks. */
    ticks: number;
}>;

/** Ten minutes at 12 ticks a second. */
const MOST_TICKS = 7200;

/** Plays one run to its end, or for `most` ticks if it doesn't end. */
export function playOut(
    spec: GameSpec,
    player: Player,
    most = MOST_TICKS,
): Run {
    const sim = createSimulation(spec);
    let now = sim.snapshot();
    while (now.status === 'running' && now.tick < most)
        now = sim.step(player(now, sim.order, sim.can));
    const { status, tick } = now;
    return {
        result: status === 'running' ? 'stuck' : status,
        ticks: tick,
        end: now,
    };
}

/**
 * Plays one run for each seed and adds them up. `spec` and `player` are made
 * afresh for each seed, so a player may remember things during its run.
 * Compare a good player with one that does nothing: a game is worth playing
 * when the first wins far more often.
 *
 * @ideas check that a game can be won; tune the difficulty; compare strategies; find runs that never end; test every seed of a generated level
 */
export function runTrials({
    spec,
    player,
    seeds,
    most,
}: Readonly<{
    /** The game for a seed. */
    spec: (seed: number) => GameSpec;
    /** A new player for a seed. */
    player: (seed: number) => Player;
    /** Which seeds, or how many, counted from 1. */
    seeds: number | readonly number[];
    /** Ticks before a run counts as stuck. Defaults to 7200. */
    most?: number;
}>): Trials {
    const list =
        typeof seeds === 'number'
            ? Array.from({ length: seeds }, (_, i) => i + 1)
            : seeds;
    const runs = list.map((seed) => playOut(spec(seed), player(seed), most));
    const count = (wanted: Run['result']) =>
        runs.filter(({ result }) => result === wanted).length;
    const lengths = runs.map(({ ticks }) => ticks).sort((a, b) => a - b);
    return {
        runs,
        won: count('won'),
        lost: count('lost'),
        stuck: count('stuck'),
        ticks: lengths[Math.floor(lengths.length / 2)] ?? 0,
    };
}
