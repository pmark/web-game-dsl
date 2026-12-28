/** Players that test the game: `npm run trials -- honey-hurry`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Player } from '../../src/gamespec/trials';
import { specFor as rules } from './spec';

/** Level 1 for any seed. Change the level here to try a later one. */
export const specFor = (seed: number) => rules(seed, 1);

const SPEED = 0.26;
const home = { x: 12, y: 12 };

/** Fills up to `load`, and with `careful` also goes home when the sky darkens. */
const gather =
    (load: number, careful = false): Player =>
    ({ entities, counters }) => {
        const bee = entities.find(({ kind }) => kind === 'bee');
        if (!bee) return undefined;
        const far = (at: { x: number; y: number }) =>
            Math.hypot(at.x - bee.at.x, at.y - bee.at.y);
        const { pollen, nectar, honey, sky } = counters;
        // It only knows about the rain once it can see it coming.
        const soon = sky < 80 && sky - 30 < far(home) / SPEED + 20;
        if (
            pollen >= load ||
            (careful && pollen > 0 && (soon || nectar + honey >= 140))
        )
            return home;
        return entities
            .filter(({ kind }) => kind === 'flower')
            .sort((a, b) => far(a.at) - far(b.at))[0]?.at;
    };

/** The same player, but seeing the game almost half a second late, as people do. */
const late = (make: () => Player): Player => {
    const play = make();
    const seen: GameSnapshot[] = [];
    return (now, order, can) => {
        seen.push(now);
        return play(
            seen.length > 9 ? (seen.shift() as GameSnapshot) : now,
            order,
            can,
        );
    };
};

export const keeper = (): Player => gather(7, true);
export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: 12 + 8 * Math.cos(tick / 40),
            y: 12 + 8 * Math.sin(tick / 40),
        }),
    one: (): Player => gather(1),
    three: (): Player => gather(3),
    five: (): Player => gather(5),
    seven: (): Player => gather(7),
    greedy: (): Player => gather(14),
    keeper,
    slow: (): Player => late(keeper),
};
