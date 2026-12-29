import { describe, expect, it } from '@jest/globals';
import { type Spot, createFlight } from '../../src/gamespec/flight';
import { createSimulation } from '../../src/gamespec/simulation';
import { playOut } from '../../src/gamespec/trials';
import { players } from './bot';
import { LAP, LOOP, SPEED, SWINGS, views } from './course';
import { options } from './game';
import { LEVELS, specFor } from './spec';

const levels = Array.from({ length: LEVELS }, (_, i) => i + 1);
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('Stunt Jet', () => {
    it.each(levels)(
        'is easy for a slow player in level %i, but not won by doing nothing',
        (level) => {
            expect(playOut(specFor(level), players.slow()).result).toBe('won');
            expect(playOut(specFor(level), players.idle()).result).toBe('lost');
        },
    );

    it('shows all three views in a lap, and the loop from the side', () => {
        expect(views.map(({ view }) => view)).toEqual([
            'behind',
            'side',
            'above',
        ]);
        expect(LOOP.from).toBeGreaterThan(views[1].from + SWINGS);
        expect(LOOP.to).toBeLessThan(views[2].from);
        expect(LAP).toBeGreaterThan(views[2].from + 300);
    });

    it('has a model for every kind', () => {
        for (const { id } of specFor(1).kinds)
            expect(Object.keys(options.models)).toContain(id);
    });

    it('lets everything stand still in the world, also when one kind turns into the next', () => {
        const spec = specFor(1);
        if (!options.flight) throw new Error('It has a flight');
        const flight = createFlight(options.flight, spec.arena);
        const game = createSimulation(spec);
        let now = game.snapshot();
        /** Where each thing was a tick ago. */
        let was: { kind: string; at: Spot }[] = [];
        let followed = 0;
        for (let tick = 0; tick < 1500; tick++) {
            const next = game.step(undefined);
            flight.ticked(now, next);
            now = next;
            flight.move({ ...now, seconds: 1 / 30 });
            const is = now.entities
                .filter(({ kind }) => kind !== 'jet')
                .map((one) => ({ kind: one.kind, at: flight.pose(one).at }));
            for (const one of is) {
                if (one.kind.endsWith('Far')) continue;
                const near = Math.min(
                    ...was
                        // `hoopSide` and `hoopSideFar` are one thing.
                        .filter(({ kind }) =>
                            kind.startsWith(one.kind.slice(0, 5)),
                        )
                        .map(({ at }) => apart(at, one.at)),
                );
                expect(near).toBeLessThan(SPEED * 2.5);
                if (near < 0.05) followed++;
            }
            was = is;
        }
        expect(followed).toBeGreaterThan(1000);
    });

    it('never flies into the island', () => {
        const spec = specFor(1);
        const land = options.setting(spec).land;
        if (!options.flight || !land) throw new Error('It has both');
        const flight = createFlight(options.flight, spec.arena);
        // As low as the thumb can take it, all the way around.
        const jet = { id: 1, kind: 'jet', radius: 1.2, at: { x: 10, y: 26.8 } };
        for (let tick = 0; tick < LAP; tick += 3) {
            flight.move({ entities: [jet], tick, seconds: 0.1 });
            const { at } = flight.pose(jet);
            expect(at.z - land.height(at)).toBeGreaterThan(1.2);
        }
    });
});
