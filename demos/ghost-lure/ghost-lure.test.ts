import type { GameSnapshot } from '../../src/gamespec/simulation';
import { PARTS, catchesIn, poseAt } from './capture';
import { type Loadout, NEEDED, YARD_TICKS, yardSpec } from './game';
import { type Route, finalOf, playRoute, winRate } from './route';
import {
    DECOY_LANTERN_ROUTE,
    QUICK_FEET_ROUTE,
    SECOND_TRAP_ROUTE,
    YARD_ONE_ROUTE,
} from './routes';
import { RunController } from './run';

const T1 = YARD_TICKS.one;
const T2 = YARD_TICKS.two;
const TRIALS = 200;
const INTENDED_MIN = 0.8;
const OTHER_MAX = 0.2;

const none: Loadout = { upgrade: 'none', extraTrap: false };
const quick: Loadout = { upgrade: 'quick', extraTrap: false };
const decoy: Loadout = { upgrade: 'decoy', extraTrap: false };
const quickWithExtra: Loadout = { upgrade: 'quick', extraTrap: true };
const traps = (spec: ReturnType<typeof yardSpec>) =>
    spec.spawns.filter((s) => s.kind === 'trap').length;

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
            ['extra trap', quickWithExtra, SECOND_TRAP_ROUTE, 2],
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

    test('the kid crosses a trap safely and a trap is spent by one catch', () => {
        const spec = yardSpec(1, none);
        const trap = spec.spawns.find((s) => s.kind === 'trap');
        if (!trap) throw new Error('no trap');
        const quiet = {
            ...spec,
            spawns: spec.spawns.filter((s) => s.kind !== 'ghost'),
        };
        const parked = playRoute(quiet, [{ tick: 1, to: trap.at }], 40);
        const last = finalOf(parked);
        expect(last.counters.touched).toBe(0);
        expect(last.entities.filter((e) => e.kind === 'trap')).toHaveLength(2);
        const withGhosts = playRoute(
            spec,
            [{ tick: 1, to: { x: 2, y: 5 } }],
            24,
        );
        const afterCatch = finalOf(withGhosts);
        expect(afterCatch.counters.caught).toBe(1);
        expect(
            afterCatch.entities.filter((e) => e.kind === 'trap'),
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
            SECOND_TRAP_ROUTE,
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

describe('bar 3: the unlocked extra trap changes where a route can go', () => {
    test('the same route and deadline win with the extra trap and lose without it', () => {
        expect(
            winRate(yardSpec(2, quickWithExtra), SECOND_TRAP_ROUTE, T2, TRIALS),
        ).toBeGreaterThanOrEqual(INTENDED_MIN);
        expect(
            winRate(yardSpec(2, quick), SECOND_TRAP_ROUTE, T2, TRIALS),
        ).toBeLessThanOrEqual(OTHER_MAX);
        expect(traps(yardSpec(2, quickWithExtra))).toBe(3);
        expect(traps(yardSpec(2, quick))).toBe(2);
    });

    test('the two loadouts differ only in the extra trap', () => {
        const withExtra = yardSpec(2, quickWithExtra);
        const without = yardSpec(2, quick);
        expect(withExtra.outcomes).toEqual(without.outcomes);
        expect(withExtra.kinds).toEqual(without.kinds);
        expect(withExtra.spawns.filter((s) => s.kind !== 'trap')).toEqual(
            without.spawns.filter((s) => s.kind !== 'trap'),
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
            'extra trap route',
            yardSpec(2, quickWithExtra),
            SECOND_TRAP_ROUTE,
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
            ctrl.snapshot?.entities.filter((e) => e.kind === 'trap'),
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

    test('repeated wins cannot stack the extra trap', () => {
        const ctrl = new RunController();
        for (let run = 0; run < 3; run++) {
            ctrl.start();
            driveRoute(ctrl, YARD_ONE_ROUTE, T1);
            ctrl.choose('quick');
            expect(
                ctrl.snapshot?.entities.filter((e) => e.kind === 'trap'),
            ).toHaveLength(run === 0 ? 2 : 3);
            driveRoute(ctrl, QUICK_FEET_ROUTE, T2);
            expect(ctrl.phase).toBe('won');
        }
        expect(ctrl.unlocked).toBe(true);
    });
});

describe('a catch that can be seen', () => {
    /** The yard-one route up to the tick of its first catch. */
    const caught = () => {
        const ctrl = new RunController();
        ctrl.start();
        for (let tick = 0; tick < T1; tick++) {
            if (tick === 0) ctrl.steer(YARD_ONE_ROUTE[0].to);
            ctrl.tick();
            if (ctrl.snapshot?.counters.caught) return ctrl.snapshot;
        }
        throw new Error('nothing was caught');
    };

    test('pairs the ghost with the trap that it touched', () => {
        const [catchOne, ...more] = catchesIn(caught().left, 3);
        expect(more).toHaveLength(0);
        expect(catchOne.trap).toEqual({ x: 5, y: 4 });
        expect(catchOne.since).toBe(3);
        const { ghost, trap } = catchOne;
        expect(Math.hypot(ghost.x - trap.x, ghost.y - trap.y)).toBeLessThan(5);
        expect(catchesIn(undefined, 0)).toHaveLength(0);
    });

    test('two ghosts caught in one tick each get their own trap', () => {
        const gone = (id: number, kind: string, x: number) =>
            ({
                id,
                kind,
                radius: 1,
                at: { x, y: 5 },
                cause: 'remove',
            }) as const;
        const both = catchesIn(
            [
                gone(1, 'ghost', 14),
                gone(2, 'ghost', 6),
                gone(3, 'trap', 3),
                gone(4, 'trap', 17),
            ],
            0,
        );
        expect(both.map(({ id, trap }) => [id, trap.x])).toEqual([
            [1, 17],
            [2, 3],
        ]);
    });

    test('pulls the ghost in, holds it, and only then winks away', () => {
        const places = { ghost: { x: 9, y: 4 }, trap: { x: 5, y: 4 } };
        const start = poseAt(places, 0);
        expect(start?.ghost).toMatchObject({ at: places.ghost, size: 1 });
        expect(start?.trap).toMatchObject({ doors: 1, full: false });
        const held = poseAt(places, (PARTS.slam + PARTS.struggle) / 2);
        expect(held?.ghost).toBeUndefined();
        expect(held?.trap).toMatchObject({ doors: 0, full: true, size: 1 });
        const winking = poseAt(places, (PARTS.fold + PARTS.wink) / 2);
        expect(winking?.trap.size).toBe(0);
        expect(winking?.wink).toBeCloseTo(0.5);
        expect(poseAt(places, PARTS.wink)).toBeUndefined();
    });
});

describe('the joystick', () => {
    /** Walks a route the way a thumb does: toward each waypoint in one of eight ways, and stops there. */
    function walk(ctrl: RunController, route: Route) {
        const phase = ctrl.phase;
        for (let tick = 1; ctrl.phase === phase; tick++) {
            const goal = [...route].reverse().find((w) => w.tick <= tick)?.to;
            const kid = ctrl.snapshot?.entities.find((e) => e.kind === 'kid');
            if (goal && kid) {
                const x = goal.x - kid.at.x;
                const y = goal.y - kid.at.y;
                const turn = Math.PI / 4;
                const angle = Math.round(Math.atan2(y, x) / turn) * turn;
                const near = Math.hypot(x, y) < 0.8;
                ctrl.steer({
                    way: near
                        ? { x: 0, y: 0 }
                        : { x: Math.cos(angle), y: Math.sin(angle) },
                });
            }
            ctrl.tick();
        }
    }

    test('wins both yards with either upgrade', () => {
        for (const [choice, route] of [
            ['quick', QUICK_FEET_ROUTE],
            ['decoy', DECOY_LANTERN_ROUTE],
        ] as const) {
            const ctrl = new RunController();
            ctrl.start();
            walk(ctrl, YARD_ONE_ROUTE);
            expect(ctrl.phase).toBe('choice');
            ctrl.choose(choice);
            walk(ctrl, route);
            expect(ctrl.phase).toBe('won');
        }
    });

    test('lets go, and the kid stands still', () => {
        const ctrl = new RunController();
        ctrl.start();
        const at = () =>
            ctrl.snapshot?.entities.find((e) => e.kind === 'kid')?.at;
        ctrl.steer({ way: { x: 0, y: -1 } });
        ctrl.tick();
        const stopped = at();
        expect(stopped?.y).toBeLessThan(10);
        ctrl.steer({ way: { x: 0, y: 0 } });
        ctrl.tick();
        ctrl.tick();
        expect(at()).toEqual(stopped);
    });
});
