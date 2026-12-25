import type { Point } from '../../src/gamespec/spec.js';
import { middle } from './bot.js';

/** A practiced dive, small enough to keep in a file. */
export type Run = Readonly<{
    seed: number;
    /** How many times the AI dived on each floor. */
    dives: number;
    floors: readonly Readonly<{
        /** Ticks the first dive took, and hearts it lost. Null means it died. */
        first: number;
        firstHurt: number | null;
        ticks: number;
        hurt: number | null;
        /** Which dive was the best one. */
        found: number;
        /** Pairs of a cell to steer for and how many ticks to. */
        steering: readonly number[];
    }>[];
}>;

/** Where a practiced dive steers on each tick of a floor. */
export function steer(run: Run, depth: number): Point[] {
    const { steering } = run.floors[depth - 1];
    return steering.flatMap((cell, i) =>
        i % 2 ? [] : Array<Point>(steering[i + 1]).fill(middle(cell)),
    );
}
