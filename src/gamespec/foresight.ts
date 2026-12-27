/** An opponent that learns: it watches how someone moves and guesses where they will be. */
import { randomFrom } from './random.js';
import type { GameSnapshot } from './simulation.js';
import type { Point } from './spec.js';

/**
 * What to learn, and how. The page or a bot asks it before every tick and does
 * something with the answer, such as pointing a kind with `pointer` movement at it.
 *
 * @ideas enemies that learn your habits; aim where the player will be; AI rival that studies you; bluffing and feints; goalkeeper that reads the shot; ghost that knows your next step
 * @example { kind: 'hero', ahead: 24, reach: 6, fears: ['robot'], likes: ['coin'] }
 */
export type ForesightOptions = Readonly<{
    /** The kind to watch. The first one alive counts. */
    kind: string;
    /** How many ticks ahead it guesses, a whole number from 4. */
    ahead: number;
    /** The farthest that kind gets in that time, in arena units. A guess is never farther away. */
    reach: number;
    /** Kinds that it runs from. The nearest is something to learn from. */
    fears?: readonly string[];
    /** Kinds that it goes to. The nearest is something to learn from. */
    likes?: readonly string[];
    /** How fast it learns, above 0 and up to 0.25. A small one takes longer to learn a habit and to drop it. Defaults to 0.06. */
    rate?: number;
}>;

/**
 * What it thinks now.
 *
 * @plain
 */
export type Foresight = Readonly<{
    /** Where it expects the kind to be `ahead` ticks from now. */
    at: Point;
    /** The guess it made `ahead` ticks ago, which was for now. */
    was?: Point;
    /** How far off that was: 0 is exactly right, and 1 is a whole `reach` away. */
    off?: number;
}>;

/** Neurons between what it sees and what it guesses. */
const HIDDEN = 14;
/** How many moments it remembers, to go over again. */
const MEMORY = 900;
/** Remembered moments that it goes over in each tick, besides the newest. */
const REVIEWS = 3;
/** How many earlier steps it sees. */
const STEPS = 4;

/** An S curve made of plain division, so that every browser gets the same numbers. */
const soft = (x: number) => x / (1 + Math.abs(x));

/**
 * A small neural network that starts out knowing nothing, and learns from one
 * player while they play. At first its guess is where the player already is. It
 * learns how they run, where they turn, and what they do near an edge, a danger
 * or a prize, so any habit makes it better and a feint makes it wrong.
 *
 * It only reads snapshots, so the same moves always teach it the same.
 */
export function createForesight({
    kind,
    ahead,
    reach,
    fears = [],
    likes = [],
    rate = 0.06,
}: ForesightOptions) {
    if (!Number.isInteger(ahead) || ahead < 4)
        throw new TypeError('`ahead` must be a whole number from 4');
    if (!(reach > 0)) throw new TypeError('`reach` must be above 0');
    // Much faster, and it would swing farther each time instead of settling.
    if (!(rate > 0 && rate <= 0.25))
        throw new TypeError('`rate` must be above 0 and at most 0.25');
    const gap = Math.max(1, Math.round(ahead / STEPS / 1.5));
    const inputs = STEPS * 2 + 8 + 1;
    type Lesson = { sees: number[]; x: number; y: number };

    let random = randomFrom(0, 'foresight');
    /** From each input to each neuron. */
    let first: number[][] = [];
    /** From each neuron, and straight from each input, to both answers. */
    let last: number[][] = [];
    let lessons: Lesson[] = [];
    let learned = 0;

    /** Where it was in the last ticks, the newest last. */
    let trail: Point[] = [];
    /** Guesses whose time hasn't come yet, the oldest first. */
    let guesses: { sees: number[]; from: Point; at: Point }[] = [];
    let tick = -1;

    function forget() {
        random = randomFrom(0, 'foresight');
        first = Array.from({ length: HIDDEN }, () =>
            Array.from({ length: inputs }, () => random.next() * 1.6 - 0.8),
        );
        last = [0, 1].map(() => new Array(HIDDEN + inputs).fill(0));
        lessons = [];
        learned = 0;
        restart();
    }

    /** Starts to watch a new run, with everything it knows. */
    function restart() {
        trail = [];
        guesses = [];
        tick = -1;
    }

    /** What the nearest of some kinds is like: the way there, longer the nearer it is. */
    function toward(
        entities: GameSnapshot['entities'],
        kinds: readonly string[],
        from: Point,
    ): Point {
        let best = reach * 2;
        let way = { x: 0, y: 0 };
        for (const { kind: its, at } of entities) {
            if (!kinds.includes(its)) continue;
            const x = at.x - from.x;
            const y = at.y - from.y;
            const far = Math.sqrt(x * x + y * y);
            if (far >= best || far === 0) continue;
            best = far;
            const near = 1 - far / (reach * 2);
            way = { x: (x / far) * near, y: (y / far) * near };
        }
        return way;
    }

    function look(
        entities: GameSnapshot['entities'],
        at: Point,
        arena: Point,
    ): number[] {
        const sees: number[] = [];
        const back = (ticks: number) =>
            trail[Math.max(0, trail.length - 1 - ticks)];
        for (let i = 0; i < STEPS; i++) {
            const to = back(i * gap);
            const from = back((i + 1) * gap);
            // 1 is about as fast as it goes.
            const full = (reach / ahead) * gap;
            sees.push((to.x - from.x) / full, (to.y - from.y) / full);
        }
        const fear = toward(entities, fears, at);
        const like = toward(entities, likes, at);
        // How close the edges are: nothing in the middle, and 1 or -1 at an edge.
        const edge = (value: number, size: number) =>
            Math.max(0, 1 - (size - value) / reach) -
            Math.max(0, 1 - value / reach);
        sees.push(fear.x, fear.y, like.x, like.y);
        sees.push(edge(at.x, arena.x), edge(at.y, arena.y));
        sees.push((2 * at.x) / arena.x - 1, (2 * at.y) / arena.y - 1);
        sees.push(1);
        return sees;
    }

    function think(sees: readonly number[]) {
        const inner = first.map((weights) => {
            let sum = 0;
            for (let i = 0; i < inputs; i++) sum += weights[i] * sees[i];
            return soft(sum);
        });
        const all = [...inner, ...sees];
        const [x, y] = last.map((weights) => {
            let sum = 0;
            for (let i = 0; i < all.length; i++) sum += weights[i] * all[i];
            return sum;
        });
        return { inner, all, x, y };
    }

    /** One small step towards the right answer, for both layers. */
    function learn({ sees, x, y }: Lesson) {
        const { inner, all, ...guess } = think(sees);
        let size = 1;
        for (const value of all) size += value * value;
        // Divided by how much it sees, so that no moment can make it swing too far.
        const step = (rate * 4) / size;
        const wrong = [x - guess.x, y - guess.y];
        const blame = inner.map(
            (value, n) =>
                (wrong[0] * last[0][n] + wrong[1] * last[1][n]) *
                (1 - Math.abs(value)) ** 2,
        );
        last.forEach((weights, side) => {
            for (let i = 0; i < all.length; i++)
                weights[i] += step * wrong[side] * all[i];
        });
        first.forEach((weights, n) => {
            for (let i = 0; i < inputs; i++)
                weights[i] += step * blame[n] * sees[i];
        });
    }

    forget();
    return {
        /**
         * Takes the snapshot before each tick, and says where the kind will be.
         * A snapshot from an earlier tick starts a new run. Returns nothing while
         * the kind isn't there. `arena` keeps the guess inside.
         */
        watch(
            { tick: now, entities }: Pick<GameSnapshot, 'tick' | 'entities'>,
            arena: Readonly<{ width: number; height: number }>,
        ): Foresight | undefined {
            if (now <= tick) restart();
            tick = now;
            const seen = entities.find((entity) => entity.kind === kind);
            if (!seen) {
                trail = [];
                guesses = [];
                return undefined;
            }
            const { at } = seen;
            trail.push(at);
            if (trail.length > STEPS * gap + 1) trail.shift();
            const due = guesses.length >= ahead ? guesses.shift() : undefined;
            let off: number | undefined;
            if (due) {
                const lesson = {
                    sees: due.sees,
                    x: (at.x - due.from.x) / reach,
                    y: (at.y - due.from.y) / reach,
                };
                const x = at.x - due.at.x;
                const y = at.y - due.at.y;
                off = Math.sqrt(x * x + y * y) / reach;
                learn(lesson);
                for (let i = 0; i < REVIEWS && lessons.length > 0; i++)
                    learn(random.pick(lessons));
                // The newest takes the place of the oldest.
                lessons[learned % MEMORY] = lesson;
                learned++;
            }
            const sees = look(entities, at, {
                x: arena.width,
                y: arena.height,
            });
            const { x, y } = think(sees);
            const long = Math.max(1, Math.sqrt(x * x + y * y));
            const within = (value: number, size: number) =>
                Math.max(0, Math.min(size, value));
            const guess = {
                x: within(at.x + (x / long) * reach, arena.width),
                y: within(at.y + (y / long) * reach, arena.height),
            };
            guesses.push({ sees, from: at, at: guess });
            return {
                at: guess,
                ...(due && { was: due.at, off }),
            };
        },
        /** How many moments it has learned from. */
        lessons: () => learned,
        /** Watches a new run with everything it knows. */
        restart: () => restart(),
        /** Forgets everything, as for a new player. */
        forget: () => forget(),
    };
}
