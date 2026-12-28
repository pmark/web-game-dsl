import { createPilot } from '../../src/gamespec/pilot';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { RANGE, canyonOf, pilot, places, sites } from './spec';

/** The four places in turn, so that every check plays all of them. */
const siteOf = (seed: number) => (seed - 1) % sites.length;
export const specFor = (seed: number) => places.nodes[siteOf(seed)].spec;

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const idle = (): Player => () => undefined;

/** Sails wherever `where` says, around the bends of the canyon. */
const sailor =
    (
        where: (
            now: GameSnapshot,
            barge: Point,
            own: Point,
            id: string,
        ) => Point | undefined,
    ) =>
    (seed = 1): Player => {
        const { id } = sites[siteOf(seed)];
        const canyon = canyonOf(id);
        const boat = createPilot(pilot);
        return (now, order) => {
            const own = now.entities.find(({ kind }) => kind === 'beacon')?.at;
            const barge = now.entities.find(({ kind }) => kind === 'barge')?.at;
            const goal = own && barge && where(now, barge, own, id);
            if (!own || !goal) {
                boat.steer(now, undefined, order);
                return undefined;
            }
            // Straight there if it is near, or else along the canyon.
            const here = canyon.part(own);
            const there = canyon.part(goal);
            const step = 5 / canyon.length;
            const to =
                Math.abs(there - here) < 2 * step
                    ? goal
                    : canyon.at(here + Math.sign(there - here) * step);
            const gap = far(own, to);
            const hard = Math.min(1, gap / 3) / Math.max(gap, 0.01);
            const stick =
                gap < 0.6
                    ? undefined
                    : { x: (to.x - own.x) * hard, y: (to.y - own.y) * hard };
            boat.steer(now, stick, order);
            return undefined;
        };
    };

/** Finds one good spot and stays there. */
export const parked = (part: number) =>
    sailor((_, __, ___, id) => canyonOf(id).at(part));

/** Stays beside the barge and never looks ahead. */
const hugger = sailor((_, barge, __, id) => {
    const canyon = canyonOf(id);
    return canyon.at(canyon.part(barge), 4.5);
});

/** Clears the way ahead, and turns back for the drifters that would get there first. */
export const escort = sailor((now, barge, own, id) => {
    const canyon = canyonOf(id);
    const at = canyon.part(barge);
    const of = (wanted: string) =>
        now.entities.filter(({ kind }) => kind === wanted);
    const [drifter] = of('drifter').sort(
        (a, b) => far(a.at, barge) - far(b.at, barge),
    );
    if (drifter && far(drifter.at, own) > RANGE - 1.5) {
        // Between the drifter and the lamp.
        const gap = Math.max(1, far(drifter.at, barge));
        return {
            x: barge.x + ((drifter.at.x - barge.x) / gap) * 4.5,
            y: barge.y + ((drifter.at.y - barge.y) / gap) * 4.5,
        };
    }
    const jam = of('jam').find(
        (one) => (canyon.part(one.at) - at) * canyon.length < 26,
    );
    if (jam) return canyon.at(canyon.part(jam.at) - 6 / canyon.length);
    const ember = of('ember').find(
        (one) => far(one.at, barge) < 16 && canyon.part(one.at) > at,
    );
    if (ember) return ember.at;
    return canyon.at(at + 6 / canyon.length, 1);
});

export const players = {
    idle,
    parked: parked(0.5),
    hugger,
    escort,
};
