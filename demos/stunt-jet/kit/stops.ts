/** What every stop in the air has in common: when it begins, and that it ends as soon as nobody waits any more. */
import type { Spawn } from '../../../src/gamespec/spec';
import { AHEAD, type FlightPlan, SWINGS } from './plan';
import { type Extra, becomes, counts, reaches } from './rules';

/** Something is seen from far away, and is in its place when the jet stands still, halfway through its slowing down. */
export const comes = (
    plan: FlightPlan,
    stop: number,
    kind: string,
    at: Spawn['at'],
): Spawn => ({
    kind,
    state: plan.legs[stop].state,
    tick: plan.legs[stop].lasts + SWINGS / 2 - AHEAD,
    at,
});
/** Ticks until something that `comes` is there. */
export const COMES = AHEAD + SWINGS / 2;

/** Whatever has the tag `waiting` keeps the jet at a stop. */
export function stopsOf(
    plan: FlightPlan,
    {
        as,
        waits,
        gives,
        gone,
    }: Readonly<{
        /** The kind that the jet is there. */
        as: string;
        /** Ticks that a stop lasts at most. */
        waits: (stop: number) => number;
        /** What becomes of those who still wait then, by their kind. Two ticks apart, so that what the last of one kind sets off still happens. */
        gives: Readonly<Record<string, string>>;
        /** Kinds that are removed once they are out of sight. */
        gone: readonly string[];
    }>,
): Required<Pick<Extra, 'counters' | 'timers' | 'transitions'>> {
    return {
        counters: { stops: 0, hovers: 0 },
        timers: plan.rescues.flatMap((state, i) => {
            const [before, after] = [plan.legs[i], plan.legs[i + 1]];
            const on = (
                state: string,
                at: number,
                target: string,
                effect:
                    | ReturnType<typeof becomes>
                    | { type: 'remove'; side: 'first' },
            ) => ({ state, at, target, effects: [effect] });
            return [
                counts(before.state, before.lasts, 'stops'),
                on(state, 1, 'flyer', becomes(as)),
                counts(state, 1, 'hovers'),
                ...Object.entries(gives).map(([kind, past], n) =>
                    on(state, SWINGS + waits(i) + 2 * n, kind, becomes(past)),
                ),
                on(after.state, 1, as, becomes('jet')),
                ...gone.map((kind) =>
                    on(after.state, 200, kind, {
                        type: 'remove',
                        side: 'first',
                    }),
                ),
            ];
        }),
        transitions: plan.rescues.flatMap((state, i) => [
            {
                from: plan.legs[i].state,
                to: state,
                when: reaches('stops', i + 1),
            },
            {
                from: state,
                to: plan.legs[i + 1].state,
                when: {
                    type: 'count',
                    of: 'waiting',
                    comparison: 'at-most',
                    value: 0,
                } as const,
            },
        ]),
    };
}
