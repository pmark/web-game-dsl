/** Players that test the game: `npm run trials -- ring-out`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { createPilot } from '../../src/gamespec/pilot';
import { createRivals, createThinker } from './rival';
import { LEVELS, specFor as rules, pilot } from './spec';

/** The first level where a careless player fails, in turn with the rest. The ones before it only teach. */
const FROM = 6;
export const specFor = (seed: number) =>
    rules(FROM + ((seed - 1) % (LEVELS - FROM + 1)), seed);

type Stick = (now: GameSnapshot, hero: Point) => Point | undefined;
/** Someone with a thumb on the stick, who can't think as the rivals do. */
const thumb = (stick: Stick): Player => {
    const flown = createPilot(pilot);
    return (now, order) => {
        const hero = now.entities.find(({ kind }) => kind === 'hero');
        flown.steer(now, hero && stick(now, hero.at), order);
        return undefined;
    };
};
/** Straight at the nearest of these, whatever is behind it. */
const chaser = (...kinds: string[]) =>
    thumb(({ entities }, hero) => {
        let best: Point | undefined;
        let near = Number.POSITIVE_INFINITY;
        for (const { kind, at } of entities) {
            const far = Math.hypot(at.x - hero.x, at.y - hero.y);
            if (kinds.includes(kind) && far < near) [best, near] = [at, far];
        }
        if (!best || !near) return undefined;
        return { x: (best.x - hero.x) / near, y: (best.y - hero.y) / near };
    });

/** A player and the rivals, on the same ice. */
export const against = (player: Player): Player => {
    const rivals = createRivals();
    return (now, order, can) => {
        player(now, order, can);
        return rivals(now, order, can);
    };
};

/** Shows the game off. The page brings the rivals. */
export const champion = () =>
    createThinker({ ahead: 12, every: 2, fears: 130 });

export const players = {
    idle: () => against(() => undefined),
    rusher: () => against(chaser('pup', 'bull', 'sly', 'boss')),
    shover: () => against(chaser('seal', 'pup', 'bull', 'sly', 'boss')),
    // Looks only a little ahead, and not often, as someone new does.
    slow: () => against(createThinker({ ahead: 11, every: 9, fears: 130 })),
    champion: () => against(champion()),
};
