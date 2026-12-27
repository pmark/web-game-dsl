import type { GameSnapshot } from '../src/gamespec/simulation';
import type { Point } from '../src/gamespec/spec';

const away = (one: Point, two: Point) =>
    Math.hypot(one.x - two.x, one.y - two.y);

/** Where the hero could go next, all the way round. */
const WAYS = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
/** How near a slime can come before it matters. */
const WARY = 5;

/**
 * Plays the homepage's game until somebody takes over: it makes friends with the
 * fox, lights it at a torch while there are slimes, and gathers the coins.
 */
export function bot({ entities, tick }: GameSnapshot): Point | undefined {
    const all = (kind: string) => entities.filter((e) => e.kind === kind);
    const [hero] = all('hero');
    if (!hero) return undefined;
    const nearest = (kind: string) =>
        all(kind).sort(
            (one, two) => away(one.at, hero.at) - away(two.at, hero.at),
        )[0];
    const [fox] = all('fox');
    const slimes = all('slime');
    /** Close behind, once it has had time to be met. */
    const follows = fox && tick > 20 && away(fox.at, hero.at) < 9;
    const goal =
        fox && !follows
            ? fox
            : fox && slimes.length > 0 && !fox.statuses?.includes('burning')
              ? nearest('torch')
              : nearest('coin');
    if (!goal) return undefined;
    const cost = (at: Point) =>
        slimes.reduce(
            (sum, slime) => sum + Math.max(0, WARY - away(slime.at, at)) ** 2,
            away(goal.at, at),
        );
    const near = Math.min(3, away(goal.at, hero.at));
    return WAYS.map((way) => ({
        x: Math.min(23, Math.max(1, hero.at.x + Math.cos(way) * near)),
        y: Math.min(23, Math.max(1, hero.at.y + Math.sin(way) * near)),
    })).sort((one, two) => cost(one) - cost(two))[0];
}
