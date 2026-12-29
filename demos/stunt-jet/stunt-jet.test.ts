import { describe, expect, it } from '@jest/globals';
import { type Spot, createFlight } from '../../src/gamespec/flight';
import { createSimulation } from '../../src/gamespec/simulation';
import { playOut } from '../../src/gamespec/trials';
import { players } from './bot';
import {
    LANDING,
    LASTS,
    LEAVES,
    PLAY,
    SPEED,
    STRIP,
    SWINGS,
    flight as plan,
} from './course';
import { options } from './game';
import { GROUND, LEVELS, specFor } from './spec';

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

    it('shows everything to pick up in one view, and nothing comes while the camera swings', () => {
        const [first, flies, last] = plan.views;
        expect(plan.views.map(({ view }) => view)).toEqual([
            'behind',
            'side',
            'side',
        ]);
        expect(first.from).toBe(0);
        expect(flies.from).toBeGreaterThan(LEAVES);
        expect(PLAY.from).toBeGreaterThan(flies.from + SWINGS);
        expect(PLAY.to).toBeLessThanOrEqual(last.from);
        expect(LANDING.over).toBeGreaterThan(last.from + SWINGS);
    });

    it.each(levels)('has to be landed gently in level %i', (level) => {
        const slammed = playOut(specFor(level), players.slam());
        expect(slammed.result).toBe('lost');
        const game = createSimulation(specFor(level));
        const slam = players.slam();
        const states = new Set<string | undefined>();
        for (let tick = 0; tick < 2200; tick++) {
            const now = game.snapshot();
            states.add(now.state);
            // Low all the way there, which must not be a crash before the airstrip.
            game.step(
                now.state === 'ready'
                    ? { x: 7, y: 2 }
                    : now.state === 'flying'
                      ? { x: 7, y: 27 }
                      : slam(now, game.order, game.can),
            );
            if (now.state === 'crashed' && now.counters.crash) {
                expect(now.tick).toBeGreaterThan(LANDING.over);
                break;
            }
        }
        expect(states).toContain('crashed');
    });

    it('lands as gently when the thumb slips sideways', () => {
        for (const aside of [-6, 6]) {
            const play = players.ace();
            const { result } = playOut(specFor(1), (now, order, can) => {
                const to = play(now, order, can);
                return to && { x: to.x + aside, y: to.y };
            });
            expect(result).toBe('won');
        }
    });

    it('is off the ground two seconds after takeoff begins', () => {
        if (!options.flight) throw new Error('It has a flight');
        const flight = createFlight(options.flight, specFor(1).arena);
        const now = { entities: [], counters: {}, tick: 0 };
        flight.ticked(
            { ...now, state: 'ready' } as never,
            { ...now, state: 'flying' } as never,
        );
        const jet = { id: 1, kind: 'jet', radius: 1.2, at: { x: 7, y: 14 } };
        const high = (tick: number) => {
            flight.move({ entities: [jet], tick, seconds: 0.03 });
            return flight.pose(jet).at.z;
        };
        expect(high(60) - high(0)).toBeGreaterThan(3);
    });

    it('takes off by itself when nobody touches the stick', () => {
        const game = createSimulation(specFor(1));
        for (let tick = 0; tick < 240; tick++) game.step(undefined);
        expect(game.snapshot().state).toBe('ready');
        for (let tick = 0; tick < 60; tick++) game.step(undefined);
        expect(game.snapshot().state).toBe('flying');
    });

    it('has a model for every kind', () => {
        for (const { id } of specFor(1).kinds)
            if (!/^(floor|floorUp|ground|lid|press|clock)$/.test(id))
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
        for (let tick = 0; tick < 1900; tick++) {
            const next = game.step(undefined);
            flight.ticked(now, next);
            now = next;
            flight.move({ ...now, seconds: 1 / 30 });
            const is = now.entities
                .filter(({ kind }) => /hoop|star|balloon/.test(kind))
                .map((one) => ({ kind: one.kind, at: flight.pose(one).at }));
            for (const one of is) {
                if (one.kind.endsWith('Far')) continue;
                const near = Math.min(
                    ...was
                        // `hoop` and `hoopFar` are one thing.
                        .filter(({ kind }) =>
                            kind.startsWith(one.kind.slice(0, 4)),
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

    it('stands on its wheels on the airstrip, and never flies into the island', () => {
        const spec = specFor(1);
        const land = options.setting(spec).land;
        if (!options.flight || !land) throw new Error('It has both');
        const flight = createFlight(options.flight, spec.arena);
        const now = { entities: [], counters: {}, tick: 0 };
        flight.ticked(
            { ...now, state: 'ready' } as never,
            { ...now, state: 'flying' } as never,
        );
        for (let tick = 0; tick <= LASTS; tick += 2) {
            const lands = tick > LANDING.over;
            // As low as the thumb can take it, all the way around.
            const y = lands ? GROUND : tick > LANDING.from + 28 ? 17.2 : 26.8;
            const jet = { id: 1, kind: 'jet', radius: 1.2, at: { x: 7, y } };
            flight.move({ entities: [jet], tick, seconds: 0.1 });
            const { at, fold } = flight.pose(jet);
            const over = at.z - land.height(at);
            if (tick < LEAVES || lands) {
                // Its wheels reach 1.97 below its middle.
                expect(over).toBeGreaterThan(1.95);
                expect(over).toBeLessThan(2.9);
                expect(fold).toBeCloseTo(0);
                expect(Math.abs(at.x - STRIP.x)).toBeLessThan(1);
                expect(at.y).toBeGreaterThan(STRIP.from);
                expect(at.y).toBeLessThan(STRIP.to);
            } else expect(over).toBeGreaterThan(1.2);
        }
    });
});
