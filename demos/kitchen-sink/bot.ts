/**
 * Plays Kitchen Sink from snapshots alone, for `?autoplay` and the tests.
 * It is a pure function, so a run always replays the same way.
 */
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { type Kind, kitchenSink } from './game.js';

type Entity = GameSnapshot['entities'][number];

const { width, height } = kitchenSink.arena;
/** How close a sponge of normal size may come to each danger, center to center. */
const DANGER: Partial<Record<Kind, number>> = {
    grease: 3.2,
    marble: 2.6,
    spit: 2.4,
    clog: 5,
    gurgle: 5,
    soda: 3.6,
};
const NORMAL = kitchenSink.kinds.find(({ id }) => id === 'sponge')?.radius ?? 0;
const REACH = 1.6;
const DIRECTIONS = 16;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Trades places with the cork farthest from the clog when it comes close, and
 * soap for a tablet when there is none, unless the sponge needs soap.
 */
export function chooseOrder({ entities }: GameSnapshot): Order | undefined {
    const sponge = entities.find(({ kind }) => kind === 'sponge');
    const clog = entities.find(({ kind }) => kind === 'clog');
    if (sponge && clog && gap(sponge.at, clog.at) < 4) {
        const [cork] = entities
            .filter(({ kind }) => kind === 'cork')
            .sort((a, b) => gap(b.at, clog.at) - gap(a.at, clog.at));
        if (cork && gap(cork.at, clog.at) > 6)
            return { command: 'dodge', target: sponge.id, with: cork.id };
    }
    const soap = entities.find(({ kind }) => kind === 'soap');
    const tablet = entities.some(({ kind }) => kind === 'tablet');
    if (!soap || tablet || (sponge?.health ?? 0) <= 4) return undefined;
    return { command: 'swap', target: soap.id };
}

export function chooseTarget(snapshot: GameSnapshot): Point {
    const all = (...kinds: Kind[]) =>
        snapshot.entities.filter(({ kind }) => kinds.includes(kind as Kind));
    const [sponge] = all('sponge');
    const middle = { x: width / 2, y: height * 0.7 };
    if (!sponge) return middle;
    const nearest = (found: Entity[]) =>
        found.sort((a, b) => gap(a.at, sponge.at) - gap(b.at, sponge.at))[0]
            ?.at;

    const wanted =
        ((sponge.health ?? 0) <= 3 ? nearest(all('soap')) : undefined) ??
        (snapshot.state === 'pull' ? nearest(all('plug')) : undefined) ??
        (snapshot.state === 'rinse' ? nearest(all('swirl')) : undefined) ??
        (snapshot.state === 'clog' ? nearest(all('tablet')) : undefined) ??
        nearest(all('droplet', 'tablet')) ??
        middle;

    // Weigh a short move in each direction: progress against nearby danger.
    const swell = sponge.radius - NORMAL;
    const cost = (to: Point) => {
        let total = gap(to, wanted);
        for (const { kind, at } of snapshot.entities) {
            const reach = DANGER[kind as Kind];
            if (reach)
                total += 6 * Math.max(0, reach + swell - gap(to, at)) ** 2;
        }
        return total;
    };
    let best = gap(sponge.at, wanted) < REACH ? wanted : sponge.at;
    for (let i = 0; i < DIRECTIONS; i++) {
        const angle = (i / DIRECTIONS) * Math.PI * 2;
        const to = {
            x: Math.min(
                width - sponge.radius,
                Math.max(sponge.radius, sponge.at.x + Math.cos(angle) * REACH),
            ),
            y: Math.min(
                height - sponge.radius,
                Math.max(sponge.radius, sponge.at.y + Math.sin(angle) * REACH),
            ),
        };
        if (cost(to) < cost(best)) best = to;
    }
    return best;
}
