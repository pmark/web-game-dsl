import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Player } from '../../src/gamespec/trials';
import { pond } from './spec';

export const specFor = (seed: number) => ({ ...pond, seed });

const of = ({ entities }: GameSnapshot, ...kinds: string[]) =>
    entities.filter(({ kind }) => kinds.includes(kind));

const idle = (): Player => () => undefined;
/** Feeds and catches whenever it can, without looking at the numbers. */
const busy =
    (what: 'both' | 'food' | 'nets'): Player =>
    (now, order, can) => {
        const [hand] = of(now, 'hand');
        const fish = of(now, 'minnow', 'fullMinnow', 'pike', 'fullPike');
        const any = fish[(now.tick * 7) % fish.length];
        if (what !== 'nets' && now.tick % 2)
            order({ command: 'feed', target: hand.id });
        else if (what !== 'food' && any)
            order({ command: 'net', target: any.id });
        return { x: 9, y: 12 };
    };

/** Looks at the numbers once a second, as an attentive person might. */
export const keeper = (): Player => (now, order, can) => {
    if (now.tick % 12) return undefined;
    const [hand] = of(now, 'hand');
    const algae = of(now, 'algae').length;
    const small = of(now, 'minnow', 'fullMinnow', 'fry').length;
    const big = of(now, 'pike', 'fullPike', 'pikelet');
    const net = (...kinds: string[]) => {
        const [fish] = of(now, ...kinds).sort(
            (a, b) => (a.health ?? 0) - (b.health ?? 0),
        );
        if (fish) order({ command: 'net', target: fish.id });
    };
    // About one pike for each eight minnows keeps both in check.
    const enough = Math.max(2, Math.ceil(small / 8));
    if (big.length > enough) net('pike', 'fullPike');
    else if (small > 6 && algae < 1.2 * small) net('minnow', 'fullMinnow');
    if (small < 8 || algae < 8) {
        const [hungry] = of(now, 'minnow').sort(
            (a, b) => (a.health ?? 0) - (b.health ?? 0),
        );
        if (hungry && can({ command: 'feed', target: hand.id })) {
            order({ command: 'feed', target: hand.id });
            return hungry.at;
        }
    }
    return undefined;
};

export const players = {
    idle,
    feeder: () => busy('food'),
    catcher: () => busy('nets'),
    busy: () => busy('both'),
    keeper,
};
