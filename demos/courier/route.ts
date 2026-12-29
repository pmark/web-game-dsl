/** Finds the way home on a street, for the proof, the bots and `?autoplay`. */
import {
    type Crossing,
    type Dash,
    type Field,
    createCrossing,
} from '../../src/gamespec/crossing';
import { atOnce } from '../../src/gamespec/levelMaker';
import { randomFrom } from '../../src/gamespec/random';
import type { Player } from '../../src/gamespec/trials';
import {
    COURIER,
    DOOR_Y,
    HEIGHT,
    LOOP,
    SECONDS,
    START_Y,
    type Street,
    TICKS_PER_SECOND,
    WIDTH,
    rules,
} from './spec';

/** Someone has to be able to do it with this much time to spare. */
const SPARE = 0.6;
export const { watch, ease, luck, plan } = createCrossing({
    arena: { width: WIDTH, height: HEIGHT },
    runner: COURIER,
    loop: LOOP,
    ticks: Math.round((SECONDS - SPARE) * TICKS_PER_SECOND),
    hot: 'hot',
    solid: 'solid',
    rooms: [0.3, 0.6, 0.9, 1.2],
    // The arches hide the rest.
    seen: ({ x }) => x > 2 && x < WIDTH - 2,
});

/** What a dash has to touch before the letterbox. */
export const goalsOf = (street: Street, heart = false): Crossing => ({
    start: { x: street.start, y: START_Y },
    stops: [
        ...street.parcels,
        ...(heart && street.heart ? [street.heart] : []),
    ].map((at) => ({ ...at, within: 0.8 })),
    end: { x: street.door, y: DOOR_Y, within: 1 },
});
export const wayHome = (
    street: Street,
    fields: readonly Field[],
    heart = false,
) => plan(fields, goalsOf(street, heart));

/**
 * Looks first, then dashes along its plan. `late` is how many ticks off its start is,
 * `sloppy` how far its steps stray, and with `greedy` it goes for the heart.
 */
export function runner(
    street: Street,
    {
        late = () => 0,
        sloppy = 0,
        greedy = false,
        seed = 1,
    }: Readonly<{
        late?: () => number;
        sloppy?: number;
        greedy?: boolean;
        seed?: number;
    }> = {},
    known?: Dash,
): Player {
    const random = randomFrom(seed, 'steps');
    const work = () => {
        const fields = atOnce(watch(rules(street))) ?? [];
        const best = greedy ? atOnce(wayHome(street, fields, true)) : undefined;
        return best ?? atOnce(wayHome(street, fields));
    };
    const { way = [], leaves = 0 } = known ?? work() ?? {};
    /** The tick of the next dash, once it is settled. */
    let next: number | undefined;
    let stray = { x: 0, y: 0 };
    return ({ tick, state, entities }) => {
        const me = entities.find(({ kind }) => kind === 'courier')?.at;
        if (!me || way.length === 0 || state === 'oops') {
            next = undefined;
            return undefined;
        }
        if (next === undefined) {
            // A look of a second, and then the next good moment.
            const from = tick + TICKS_PER_SECOND;
            next = from + ((((leaves - from) % LOOP) + LOOP) % LOOP);
            next = Math.max(tick, next + Math.round(late()));
        }
        if (tick < next) return me;
        const step = tick - next;
        if (step % 6 === 0)
            stray = {
                x: (random.next() - 0.5) * 2 * sloppy,
                y: (random.next() - 0.5) * 2 * sloppy,
            };
        const to = way[Math.min(way.length - 1, step + 1)];
        const last = step >= way.length - 6;
        return last ? to : { x: to.x + stray.x, y: to.y + stray.y };
    };
}
