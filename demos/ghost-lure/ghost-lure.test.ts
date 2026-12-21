import type { GameSnapshot } from '../../src/gamespec/simulation';
import { type Loadout, NEEDED, YARD_TICKS, yardSpec } from './game';
import { type Route, finalOf, playRoute, winRate } from './route';
import {
    DECOY_LANTERN_ROUTE,
    QUICK_FEET_ROUTE,
    SECOND_CIRCLE_ROUTE,
    YARD_ONE_ROUTE,
} from './routes';
import { RunController } from './run';

const T1 = YARD_TICKS.one;
const T2 = YARD_TICKS.two;
const TRIALS = 200;
const INTENDED_MIN = 0.8;
const OTHER_MAX = 0.2;

const none: Loadout = { upgrade: 'none', secondCircle: false };
const quick: Loadout = { upgrade: 'quick', secondCircle: false };
const decoy: Loadout = { upgrade: 'decoy', secondCircle: false };
const quickWithSecond: Loadout = { upgrade: 'quick', secondCircle: true };
const salts = (spec: ReturnType<typeof yardSpec>) =>
    spec.spawns.filter((s) => s.kind === 'salt').length;

/** Feeds a route through the controller, one steer per waypoint tick. */
function driveRoute(ctrl: RunController, route: Route, ticks: number) {
    const byTick = new Map(route.map((w) => [w.tick, w.to]));
    for (
        let tick = 1;
        tick <= ticks &&
        ctrl.phase !== 'won' &&
        ctrl.phase !== 'lost' &&
        ctrl.phase !== 'choice';
        tick++
    ) {
        const to = byTick.get(tick);
        if (to) ctrl.steer(to);
        ctrl.tick();
    }
}

describe('the central rule: a yard is won by catching ghosts, not by surviving', () => {
    test('a yard with no ghosts is lost at the clock, not won', () => {
        for (const yard of [1, 2] as const) {
            const spec = yardSpec(yard, none);
            const quiet = {
                ...spec,
                spawns: spec.spawns.filter((s) => s.kind !== 'ghost'),
            };
            const final = finalOf(playRoute(quiet, [], T2));
            expect(final.status).toBe('lost');
            expect(final.counters).toMatchObject({ caught: 0, touched: 0 });
            expect(final.tick).toBe(yard === 1 ? T1 : T2);
        }
    });

    test('every winning route ends with at least the needed catches', () => {
        const wins: [string, Loadout, Route, 1 | 2][] = [
            ['yard one', none, YARD_ONE_ROUTE, 1],
            ['quick feet', quick, QUICK_FEET_ROUTE, 2],
            ['decoy lantern', decoy, DECOY_LANTERN_ROUTE, 2],
            ['second circle', quickWithSecond, SECOND_CIRCLE_ROUTE, 2],
        ];
        for (const [, loadout, route, yard] of wins) {
            const final = finalOf(
                playRoute(yardSpec(yard, loadout), route, yard === 1 ? T1 : T2),
            );
            expect(final.status).toBe('won');
            expect(final.counters.caught).toBeGreaterThanOrEqual(
                yard === 1 ? NEEDED.one : NEEDED.two,
            );
            expect(final.counters.touched).toBe(0);
        }
    });

    test('the wisp crosses salt safely and a circle is spent by one catch', () => {
        const spec = yardSpec(1, none);
        const circle = spec.spawns.find((s) => s.kind === 'salt');
        if (!circle) throw new Error('no circle');
        const quiet = {
            ...spec,
            spawns: spec.spawns.filter((s) => s.kind !== 'ghost'),
        };
        const parked = playRoute(quiet, [{ tick: 1, to: circle.at }], 40);
        const last = finalOf(parked);
        expect(last.counters.touched).toBe(0);
        expect(last.entities.filter((e) => e.kind === 'salt')).toHaveLength(2);
        const withGhosts = playRoute(
            spec,
            [{ tick: 1, to: { x: 2, y: 5 } }],
            24,
        );
        const afterCatch = finalOf(withGhosts);
        expect(afterCatch.counters.caught).toBe(1);
        expect(
            afterCatch.entities.filter((e) => e.kind === 'salt'),
        ).toHaveLength(1);
    });
});

describe('bar 1: yard one needs steering, not holding', () => {
    test('no held point across a grid of the arena wins yard one', () => {
        const spec = yardSpec(1, none);
        const held: string[] = [];
        let points = 0;
        for (let x = 0.5; x <= 19.5; x += 1) {
            for (let y = 0.5; y <= 19.5; y += 1) {
                points++;
                const final = finalOf(
                    playRoute(spec, [{ tick: 1, to: { x, y } }], T1),
                );
                if (final.status === 'won') held.push(`${x},${y}`);
            }
        }
        expect(points).toBe(400);
        expect(held).toEqual([]);
    });

    test('standing still loses yard one', () => {
        const final = finalOf(playRoute(yardSpec(1, none), [], T1));
        expect(final.status).toBe('lost');
    });

    test('a named steering route wins yard one', () => {
        const final = finalOf(playRoute(yardSpec(1, none), YARD_ONE_ROUTE, T1));
        expect(final).toMatchObject({ status: 'won' });
        expect(final.counters.caught).toBe(NEEDED.one);
        expect(winRate(yardSpec(1, none), YARD_ONE_ROUTE, T1, TRIALS)).toBe(1);
    });
});

describe('bar 2: each yard-two upgrade has its own route', () => {
    test('route sizes stay hand-explainable', () => {
        for (const route of [
            YARD_ONE_ROUTE,
            QUICK_FEET_ROUTE,
            DECOY_LANTERN_ROUTE,
            SECOND_CIRCLE_ROUTE,
        ])
            expect(route.length).toBeLessThanOrEqual(5);
    });

    test('Quick Feet route wins with Quick Feet and loses with Decoy Lantern', () => {
        expect(
            winRate(yardSpec(2, quick), QUICK_FEET_ROUTE, T2, TRIALS),
        ).toBeGreaterThanOrEqual(INTENDED_MIN);
        expect(
            winRate(yardSpec(2, decoy), QUICK_FEET_ROUTE, T2, TRIALS),
        ).toBeLessThanOrEqual(OTHER_MAX);
    });

    test('Decoy Lantern route wins with Decoy Lantern and loses with Quick Feet', () => {
        expect(
            winRate(yardSpec(2, decoy), DECOY_LANTERN_ROUTE, T2, TRIALS),
        ).toBeGreaterThanOrEqual(INTENDED_MIN);
        expect(
            winRate(yardSpec(2, quick), DECOY_LANTERN_ROUTE, T2, TRIALS),
        ).toBeLessThanOrEqual(OTHER_MAX);
    });

    test('both routes lose to the other loadout by touch, not only at the clock', () => {
        const a = finalOf(playRoute(yardSpec(2, decoy), QUICK_FEET_ROUTE, T2));
        const b = finalOf(
            playRoute(yardSpec(2, quick), DECOY_LANTERN_ROUTE, T2),
        );
        expect(a.status).toBe('lost');
        expect(a.tick).toBeLessThan(T2);
        expect(b.status).toBe('lost');
        expect(b.tick).toBeLessThan(T2);
    });
});

describe('bar 3: the unlocked second circle changes where a route can go', () => {
    test('the same route and deadline win with the extra circle and lose without it', () => {
        expect(
            winRate(
                yardSpec(2, quickWithSecond),
                SECOND_CIRCLE_ROUTE,
                T2,
                TRIALS,
            ),
        ).toBeGreaterThanOrEqual(INTENDED_MIN);
        expect(
            winRate(yardSpec(2, quick), SECOND_CIRCLE_ROUTE, T2, TRIALS),
        ).toBeLessThanOrEqual(OTHER_MAX);
        expect(salts(yardSpec(2, quickWithSecond))).toBe(3);
        expect(salts(yardSpec(2, quick))).toBe(2);
    });

    test('the two loadouts differ only in the extra circle', () => {
        const withCircle = yardSpec(2, quickWithSecond);
        const without = yardSpec(2, quick);
        expect(withCircle.outcomes).toEqual(without.outcomes);
        expect(withCircle.kinds).toEqual(without.kinds);
        expect(withCircle.spawns.filter((s) => s.kind !== 'salt')).toEqual(
            without.spawns.filter((s) => s.kind !== 'salt'),
        );
    });

    test('yard two can be won without the unlock', () => {
        expect(
            winRate(yardSpec(2, quick), QUICK_FEET_ROUTE, T2),
        ).toBeGreaterThan(INTENDED_MIN);
        expect(
            winRate(yardSpec(2, decoy), DECOY_LANTERN_ROUTE, T2),
        ).toBeGreaterThan(INTENDED_MIN);
    });
});

describe('bar 4: identical inputs replay to identical snapshots', () => {
    const frames = (snapshots: readonly GameSnapshot[]) =>
        snapshots.map((s) => JSON.stringify(s));

    test.each([
        ['yard one route', yardSpec(1, none), YARD_ONE_ROUTE, T1],
        ['quick feet route', yardSpec(2, quick), QUICK_FEET_ROUTE, T2],
        ['decoy route', yardSpec(2, decoy), DECOY_LANTERN_ROUTE, T2],
        [
            'second circle route',
            yardSpec(2, quickWithSecond),
            SECOND_CIRCLE_ROUTE,
            T2,
        ],
    ])('%s replays identically', (_, spec, route, ticks) => {
        expect(frames(playRoute(spec, route, ticks))).toEqual(
            frames(playRoute(spec, route, ticks)),
        );
    });

    test('the run controller replays a route to the same outcome and tick', () => {
        const once = () => {
            const ctrl = new RunController();
            ctrl.start();
            driveRoute(ctrl, YARD_ONE_ROUTE, T1);
            return [
                ctrl.phase,
                ctrl.snapshot?.tick,
                JSON.stringify(ctrl.snapshot),
            ];
        };
        expect(once()).toEqual(once());
        expect(once()[0]).toBe('choice');
    });
});

describe('run flow and unlock', () => {
    test('win yard one, choose, win yard two; the unlock is earned once and survives restart', () => {
        const ctrl = new RunController();
        ctrl.start();
        driveRoute(ctrl, YARD_ONE_ROUTE, T1);
        expect(ctrl.phase).toBe('choice');
        expect(ctrl.unlocked).toBe(false);
        ctrl.choose('quick');
        expect(ctrl.phase).toBe('yard-two');
        driveRoute(ctrl, QUICK_FEET_ROUTE, T2);
        expect(ctrl.phase).toBe('won');
        expect(ctrl.unlocked).toBe(true);

        ctrl.start();
        expect(ctrl.upgrade).toBe('none');
        expect(ctrl.snapshot).toMatchObject({
            tick: 0,
            counters: { caught: 0, touched: 0 },
        });
        driveRoute(ctrl, YARD_ONE_ROUTE, T1);
        ctrl.choose('quick');
        expect(ctrl.unlocked).toBe(true);
        expect(ctrl.snapshot?.tick).toBe(0);
        expect(
            ctrl.snapshot?.entities.filter((e) => e.kind === 'salt'),
        ).toHaveLength(3);
    });

    test('a loss in either yard earns no unlock', () => {
        const lostYardOne = new RunController();
        lostYardOne.start();
        for (let i = 0; i < T1; i++) lostYardOne.tick();
        expect(lostYardOne.phase).toBe('lost');
        expect(lostYardOne.unlocked).toBe(false);

        const lostYardTwo = new RunController();
        lostYardTwo.start();
        driveRoute(lostYardTwo, YARD_ONE_ROUTE, T1);
        lostYardTwo.choose('decoy');
        for (let i = 0; i < T2 && lostYardTwo.phase === 'yard-two'; i++)
            lostYardTwo.tick();
        expect(lostYardTwo.phase).toBe('lost');
        expect(lostYardTwo.unlocked).toBe(false);
    });

    test('repeated wins cannot stack the second circle', () => {
        const ctrl = new RunController();
        for (let run = 0; run < 3; run++) {
            ctrl.start();
            driveRoute(ctrl, YARD_ONE_ROUTE, T1);
            ctrl.choose('quick');
            expect(
                ctrl.snapshot?.entities.filter((e) => e.kind === 'salt'),
            ).toHaveLength(run === 0 ? 2 : 3);
            driveRoute(ctrl, QUICK_FEET_ROUTE, T2);
            expect(ctrl.phase).toBe('won');
        }
        expect(ctrl.unlocked).toBe(true);
    });
});
