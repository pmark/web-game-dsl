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
import { game, options } from './game';
import { GROUND, HEIGHT, HOME, LEVELS, RANGE, WIDTH, specFor } from './spec';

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
            'behind',
            'side',
        ]);
        expect(first.from).toBe(0);
        expect(flies.from).toBeGreaterThan(LEAVES);
        expect(PLAY.from).toBeGreaterThan(Number(flies.from) + SWINGS);
        // The landing begins with its state.
        expect(last.from).toEqual({ state: 'landing' });
        expect(PLAY.to).toBeLessThanOrEqual(LANDING.from);
        expect(LANDING.over).toBeGreaterThan(LANDING.from + SWINGS);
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
                    ? { x: HOME.x, y: 2 }
                    : now.state === 'flying'
                      ? { x: HOME.x, y: HEIGHT }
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
                if (now.state !== 'landing' || !to) return to;
                return { x: to.x + aside, y: to.y };
            });
            expect(result).toBe('won');
        }
    });

    it.each([HOME.y - RANGE, HOME.y + RANGE])(
        'leaves enough airstrip to a jet that flew at %i',
        (y) => {
            const game = createSimulation(specFor(1));
            for (let [tick, down] = [0, 0]; ; tick++) {
                expect(tick).toBeLessThan(2000);
                const { state, entities } = game.snapshot();
                if (state === 'rolling') break;
                expect(state).not.toBe('crashed');
                // Waits a second after the arrow, and then takes nearly three seconds.
                if (entities.some(({ kind }) => kind === 'sink')) down++;
                const jet = entities.find(({ kind }) => kind === 'jetDown');
                game.step(
                    jet
                        ? {
                              x: jet.at.x,
                              y: jet.at.y + (down > 30 ? 0.13 : 0),
                          }
                        : { x: HOME.x, y: state === 'ready' ? 2 : y },
                );
            }
        },
    );

    it.each([HOME.y, 2, undefined])(
        'sets down gently whoever stays up, with the thumb at %p',
        (y) => {
            const game = createSimulation(specFor(1));
            const states = new Set<string | undefined>();
            for (let tick = 0; tick < 2000; tick++) {
                states.add(game.snapshot().state);
                game.step(y === undefined ? undefined : { x: HOME.x, y });
            }
            expect([...states].slice(0, 5)).toEqual([
                'ready',
                'flying',
                'landing',
                'rolling',
                'landed',
            ]);
        },
    );

    it('only crashes with nearly all of the stick, and then goes to pieces', () => {
        const end = (much: number) => {
            const game = createSimulation(specFor(1));
            for (let tick = 0; ; tick++) {
                const { state, entities } = game.snapshot();
                if (state === 'rolling' || state === 'crashed' || tick > 2000)
                    return [
                        state,
                        entities.find(({ kind }) => /jet|wreck/.test(kind))
                            ?.kind,
                    ];
                const jet = entities.find(({ kind }) => kind === 'jetDown');
                game.step(
                    jet
                        ? { x: jet.at.x, y: jet.at.y + 0.42 * much }
                        : { x: HOME.x, y: state === 'ready' ? 2 : HOME.y },
                );
            }
        };
        for (const much of [0.2, 0.5, 0.8])
            expect(end(much)).toEqual(['rolling', 'jetDown']);
        expect(end(1)).toEqual(['crashed', 'wreck']);
    });

    it('lands gently with an arrow key held down all the way', () => {
        const hard = game.softKeys?.landing ?? 1;
        const run = createSimulation(specFor(1));
        for (let tick = 0; tick < 2000; tick++) {
            const { state, entities } = run.snapshot();
            expect(state).not.toBe('crashed');
            if (state === 'rolling') return;
            const at = entities.find(({ kind }) => /^jet/.test(kind))?.at;
            // As far as the stick leads it in one tick, which is its full speed or a part of it.
            const much = state === 'landing' ? 0.42 * hard : 1;
            // Up to take off, and then down until it stands.
            const way = state === 'ready' ? -1 : 1;
            run.step(at && { x: at.x, y: at.y + way * much });
        }
        throw new Error('It never landed');
    });

    it('is off the ground two seconds after takeoff begins', () => {
        if (!options.flight) throw new Error('It has a flight');
        const flight = createFlight(options.flight, specFor(1).arena);
        const now = { entities: [], counters: {}, tick: 0 };
        flight.ticked(
            { ...now, state: 'ready' } as never,
            { ...now, state: 'flying' } as never,
        );
        const jet = { id: 1, kind: 'jet', radius: 1.2, at: HOME };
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
            if (
                !/^(edge|floor|floorUp|ground|lid|lidDown|settler|clock)$/.test(
                    id,
                )
            )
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
        // As low as the thumb can take it, and in the middle and at both sides, all the way around.
        for (const x of [1.2, HOME.x, WIDTH - 1.2]) {
            flight.reset();
            flight.ticked(
                { ...now, state: 'ready' } as never,
                { ...now, state: 'flying' } as never,
            );
            for (let tick = 0; tick <= LASTS; tick += 2) {
                if (tick - LANDING.from === 0 || tick - LANDING.from === 1)
                    flight.ticked(
                        { ...now, tick: tick - 1, state: 'flying' } as never,
                        { ...now, tick, state: 'landing' } as never,
                    );
                const lands = tick > LANDING.over;
                const low = tick < LANDING.from ? HOME.y + RANGE : GROUND - 7;
                const y = lands ? GROUND : low;
                const jet = { id: 1, kind: 'jet', radius: 1.2, at: { x, y } };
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
        }
    });
});
