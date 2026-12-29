import { describe, expect, it } from '@jest/globals';
import { type Spot, createFlight } from '../gamespec/flight';
import { createRail } from '../gamespec/rail';
import { createSimulation } from '../gamespec/simulation';
import type { GameSpec, Point } from '../gamespec/spec';

const arena = { width: 20, height: 28 };
const middle = { x: 10, y: 14 };
const rail = createRail({
    things: {
        ring: { radius: 2, tags: ['good'] },
        rock: {
            radius: 1.5,
            health: 1,
            drops: [{ on: 'defeat', kind: 'dust' }],
        },
    },
    ahead: 60,
});
/** A small game, like the one in the guide's "Fly the Star Fox way". */
const spec = (at: Point): GameSpec => ({
    version: 1,
    arena,
    counters: { rings: 0 },
    outcomes: [],
    kinds: [
        ...rail.kinds,
        { id: 'dust', radius: 0.5, lifetime: 9 },
        {
            id: 'ship',
            radius: 1,
            movement: [{ type: 'pointer', speed: 0.5 }],
        },
    ],
    spawns: [{ kind: 'ship', tick: 0, at: middle }, rail.put('ring', 90, at)],
    contacts: [
        {
            first: 'ship',
            second: 'good',
            effects: [
                { type: 'add', counter: 'rings', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
});

describe('rail', () => {
    it('can be touched when it arrives, and neither before nor after', () => {
        const caught = (at: Point, meets: number) => {
            const game = createSimulation(spec(at));
            for (let tick = 0; tick < 170; tick++)
                game.step(tick >= meets ? at : middle);
            return game.snapshot().counters.rings;
        };
        expect(caught(middle, 0)).toBe(1);
        expect(caught({ x: 3, y: 20 }, 0)).toBe(1);
        // Once it has gone past, it is too late.
        expect(caught({ x: 3, y: 20 }, 95)).toBe(0);
        const game = createSimulation(spec(middle));
        while (!game.snapshot().counters.rings) game.step(middle);
        expect(Math.abs(game.snapshot().tick - 90)).toBeLessThanOrEqual(3);
    });

    it('stands still in the world all the way, while the flyer goes by', () => {
        const flight = createFlight(
            {
                follows: 'ship',
                speed: 0.4,
                course: {
                    corners: [
                        { x: 0, y: 60, z: 12 },
                        { x: 60, y: 0, z: 18 },
                        { x: 120, y: 60, z: 12 },
                    ],
                },
                views: [{ from: 0, view: 'behind' }],
                things: rail.things,
            },
            arena,
        );
        const game = createSimulation(spec({ x: 3, y: 20 }));
        const seen = new Set<string>();
        let first: Spot | undefined;
        let now = game.snapshot();
        for (let tick = 0; tick < 170; tick++) {
            const next = game.step(middle);
            flight.ticked(now, next);
            now = next;
            flight.move({ ...now, seconds: 1 / 30 });
            const ring = now.entities.find(({ kind }) => /^ring/.test(kind));
            if (!ring) continue;
            seen.add(ring.kind);
            const { at } = flight.pose(ring);
            first ??= at;
            expect(
                Math.hypot(at.x - first.x, at.y - first.y, at.z - first.z),
            ).toBeLessThan(1);
        }
        expect([...seen]).toEqual(['ringFar', 'ring', 'ringPast']);
    });

    it('keeps tags and drops to the moment when it is there', () => {
        const kind = (id: string) => rail.kinds.find((one) => one.id === id);
        expect(kind('ring')?.tags).toEqual(['good']);
        expect(kind('ringFar')?.tags).toBeUndefined();
        expect(kind('ringPast')?.tags).toBeUndefined();
        expect(kind('rock')?.drops).toEqual([
            { on: 'defeat', kind: 'dust' },
            { on: 'expire', kind: 'rockPast' },
        ]);
    });

    it('refuses what can not be', () => {
        expect(() => rail.put('ring', 59, middle)).toThrow(/60 ticks before/);
        expect(() => rail.put('ringFar', 90, middle)).toThrow(/ringFar/);
        expect(() => createRail({ things: {}, ahead: 2 })).toThrow(/ahead/);
        expect(() => createRail({ things: {}, near: 0 })).toThrow(/near/);
        expect(rail.put('rock', 70, middle, 'flying')).toEqual({
            kind: 'rockFar',
            tick: 10,
            at: middle,
            state: 'flying',
        });
    });
});
