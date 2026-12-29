/** Players for `npm run trials -- courier`, the tests and `?autoplay`. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { GameSpec } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { runner } from './route';
import { levels, streetOf } from './streets';

export const specFor = (seed: number): GameSpec =>
    levels.spec({ level: 1 + ((seed - 1) % 12), seed, carried: {} });

const place = ({ entities }: GameSnapshot, wanted: string) =>
    entities.find(({ kind }) => kind === wanted)?.at;

/** Never leaves the doorstep. */
const idle = (): Player => () => undefined;

/** Goes straight for the parcels and then the letterbox, and never looks. */
const hasty = (): Player => (now) =>
    place(now, 'parcel') ?? place(now, 'open') ?? place(now, 'shut');

/**
 * Works a way out from the doorstep, waits for its moment and dashes. `late` is how
 * many ticks off its start can be, and `sloppy` how far its steps stray.
 */
const looks =
    (late: number, sloppy: number) =>
    (seed = 1): Player => {
        const random = randomFrom(seed, 'late');
        let plan: Player | undefined;
        return (now, order, can) => {
            const street = plan ? undefined : streetOf(now);
            if (street)
                plan = runner(street, {
                    late: () => (random.next() - 0.5) * 2 * late,
                    sloppy,
                    seed,
                    greedy: true,
                });
            return plan?.(now, order, can);
        };
    };
/** Leaves up to a quarter of a second early or late, and strays a little. */
const clumsy = looks(7, 0.6);
export const planner = looks(0, 0);

export const players = { idle, hasty, clumsy, planner };
