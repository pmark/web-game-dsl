import type { GameSnapshot } from '../../src/gamespec/simulation';
import { YARD_TICKS, yardSpec } from './game';
import { type Route, finalOf, playRoute } from './route';
import {
    DECOY_LANTERN_ROUTE,
    QUICK_FEET_ROUTE,
    SECOND_CIRCLE_ROUTE,
    YARD_ONE_ROUTE,
} from './routes';
import { RunController } from './run';

const T1 = YARD_TICKS.one;
const T2 = YARD_TICKS.two;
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

describe('bar 1: yard one needs steering, not holding', () => {
    test('no held point across a grid of the arena wins yard one', () => {
        const spec = yardSpec(1, { upgrade: 'none', secondCircle: false });
        const held: string[] = [];
        for (let x = 0.5; x <= 19.5; x += 1) {
            for (let y = 0.5; y <= 19.5; y += 1) {
                const final = finalOf(
                    playRoute(spec, [{ tick: 1, to: { x, y } }], T1),
                );
                if (final.status === 'won') held.push(`${x},${y}`);
            }
        }
        expect(held).toEqual([]);
    });

    test('standing still loses yard one', () => {
        const final = finalOf(
            playRoute(
                yardSpec(1, { upgrade: 'none', secondCircle: false }),
                [],
                T1,
            ),
        );
        expect(final.status).toBe('lost');
    });

    test('a named steering route wins yard one at the deadline', () => {
        const final = finalOf(
            playRoute(
                yardSpec(1, { upgrade: 'none', secondCircle: false }),
                YARD_ONE_ROUTE,
                T1,
            ),
        );
        expect(final).toMatchObject({ status: 'won', tick: T1 });
    });
});

describe('bar 2: each yard-two upgrade has its own route', () => {
    test('Quick Feet route wins with Quick Feet and loses with Decoy Lantern', () => {
        const won = finalOf(
            playRoute(
                yardSpec(2, { upgrade: 'quick', secondCircle: false }),
                QUICK_FEET_ROUTE,
                T2,
            ),
        );
        const lost = finalOf(
            playRoute(
                yardSpec(2, { upgrade: 'decoy', secondCircle: false }),
                QUICK_FEET_ROUTE,
                T2,
            ),
        );
        expect(won).toMatchObject({ status: 'won', tick: T2 });
        expect(lost.status).toBe('lost');
        expect(lost.tick).toBeLessThan(T2);
    });

    test('Decoy Lantern route wins with Decoy Lantern and loses with Quick Feet', () => {
        const won = finalOf(
            playRoute(
                yardSpec(2, { upgrade: 'decoy', secondCircle: false }),
                DECOY_LANTERN_ROUTE,
                T2,
            ),
        );
        const lost = finalOf(
            playRoute(
                yardSpec(2, { upgrade: 'quick', secondCircle: false }),
                DECOY_LANTERN_ROUTE,
                T2,
            ),
        );
        expect(won).toMatchObject({ status: 'won', tick: T2 });
        expect(lost.status).toBe('lost');
        expect(lost.tick).toBeLessThan(T2);
    });
});

describe('bar 3: the unlocked second circle changes where a route can go', () => {
    test('the same route and deadline win with the second circle and lose without it', () => {
        const withCircle = finalOf(
            playRoute(
                yardSpec(2, { upgrade: 'quick', secondCircle: true }),
                SECOND_CIRCLE_ROUTE,
                T2,
            ),
        );
        const without = finalOf(
            playRoute(
                yardSpec(2, { upgrade: 'quick', secondCircle: false }),
                SECOND_CIRCLE_ROUTE,
                T2,
            ),
        );
        expect(withCircle).toMatchObject({ status: 'won', tick: T2 });
        expect(without.status).toBe('lost');
        expect(without.tick).toBeLessThan(T2);
        expect(
            salts(yardSpec(2, { upgrade: 'quick', secondCircle: true })),
        ).toBe(2);
        expect(
            salts(yardSpec(2, { upgrade: 'quick', secondCircle: false })),
        ).toBe(1);
    });
});

describe('bar 4: identical inputs replay to identical snapshots', () => {
    const frames = (snapshots: readonly GameSnapshot[]) =>
        snapshots.map((s) => JSON.stringify(s));

    test.each([
        [
            'yard one route',
            yardSpec(1, { upgrade: 'none', secondCircle: false }),
            YARD_ONE_ROUTE,
            T1,
        ],
        [
            'quick feet route',
            yardSpec(2, { upgrade: 'quick', secondCircle: false }),
            QUICK_FEET_ROUTE,
            T2,
        ],
        [
            'decoy route',
            yardSpec(2, { upgrade: 'decoy', secondCircle: false }),
            DECOY_LANTERN_ROUTE,
            T2,
        ],
        [
            'second circle route',
            yardSpec(2, { upgrade: 'quick', secondCircle: true }),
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
    });

    test('a loss in either yard earns no unlock', () => {
        const lostYardOne = new RunController();
        lostYardOne.start();
        lostYardOne.tick();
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
            // After the first win the second circle is present, so the unlocked route is the one that wins.
            driveRoute(
                ctrl,
                ctrl.unlocked ? SECOND_CIRCLE_ROUTE : QUICK_FEET_ROUTE,
                T2,
            );
            expect(ctrl.phase).toBe('won');
        }
        expect(ctrl.unlocked).toBe(true);
        ctrl.start();
        driveRoute(ctrl, YARD_ONE_ROUTE, T1);
        ctrl.choose('quick');
        expect(
            salts(
                yardSpec(2, { upgrade: 'quick', secondCircle: ctrl.unlocked }),
            ),
        ).toBe(2);
    });
});
