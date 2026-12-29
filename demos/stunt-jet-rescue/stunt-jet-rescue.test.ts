import { describe, expect, it } from '@jest/globals';
import { type Spot, createFlight } from '../../src/gamespec/flight';
import { createSimulation } from '../../src/gamespec/simulation';
import { type Player, playOut } from '../../src/gamespec/trials';
import { players } from './bot';
import { KNOTS, plan as reef } from './coral-reef';
import { LEVELS, game, optionsFor, specOf } from './game';
import { PEOPLE, plan } from './sea-rescue';

const REEF = 2;
const options = optionsFor(specOf(1));
const specFor = specOf;
const levels = Array.from({ length: LEVELS }, (_, i) => i + 1);
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Plays a level, and says how long each stop lasted and who was aboard after it. */
function stops(level: number, play: Player) {
    const run = createSimulation(specFor(level));
    const found: { lasts: number; saved: number }[] = [];
    let since = 0;
    for (let tick = 0; tick < 4000; tick++) {
        const was = run.snapshot();
        const now = run.step(play(was, run.order, run.can));
        if (now.state === was.state) continue;
        if (plan.rescues.includes(now.state ?? '')) since = now.tick;
        if (plan.rescues.includes(was.state ?? ''))
            found.push({ lasts: now.tick - since, saved: now.counters.saved });
        if (now.state === 'landing') return found;
    }
    throw new Error('It never landed');
}

describe('Stunt Jet Rescue', () => {
    it.each(levels)(
        'is easy for a slow player in level %i, and only won by rescuing people',
        (level) => {
            expect(playOut(specFor(level), players.slow()).result).toBe('won');
            expect(playOut(specFor(level), players.idle()).result).toBe('lost');
            expect(playOut(specFor(level), players.passer()).result).toBe(
                'lost',
            );
        },
    );

    it('flies on as soon as everyone is aboard, and waits long for whoever is slow', () => {
        const quick = stops(1, players.ace());
        const never = stops(1, players.passer());
        let all = 0;
        PEOPLE.forEach((people, i) => {
            all += people.length;
            expect(quick[i].saved).toBe(all);
            expect(quick[i].lasts).toBeLessThan(70 + 60 * people.length);
            expect(never[i].saved).toBe(0);
            // Four seconds for each.
            expect(never[i].lasts).toBeGreaterThanOrEqual(
                70 + 120 * people.length,
            );
        });
    });

    it.each(['ace', 'passer'] as const)(
        'lets everyone and everything stand still in the world, however long it stops, for %s',
        (name) => {
            const spec = specFor(1);
            if (!options.flight) throw new Error('It has a flight');
            const flight = createFlight(options.flight, spec.arena);
            const run = createSimulation(spec);
            const play = players[name]();
            let now = run.snapshot();
            let was: { kind: string; at: Spot }[] = [];
            let people = 0;
            let eye: Spot | undefined;
            while (now.state !== 'landing') {
                const next = run.step(play(now, run.order, run.can));
                flight.ticked(now, next);
                now = next;
                flight.move({ ...now, seconds: 1 / 30 });
                const is = now.entities
                    .filter(({ kind }) => /person|trouble/.test(kind))
                    .map((one) => ({
                        kind: one.kind,
                        at: flight.pose(one).at,
                    }));
                for (const one of is) {
                    if (one.kind.endsWith('Far') && now.tick % 7) continue;
                    // `person` and `personFar` are one thing. One that is new has nothing before it.
                    const near = Math.min(
                        ...was
                            .filter(({ kind }) =>
                                kind.startsWith(one.kind.slice(0, 4)),
                            )
                            .map(({ at }) => apart(at, one.at)),
                    );
                    if (/^person(Past)?$/.test(one.kind)) {
                        people++;
                        expect(near).toBeLessThan(0.7);
                    }
                }
                was = is;
                // The camera never jumps, on the way into a stop or out of it.
                const at = flight.camera(0.47, 0.34).eye;
                if (eye && now.state !== 'ready' && now.tick > 120)
                    expect(apart(at, eye)).toBeLessThan(2.5);
                eye = at;
            }
            expect(people).toBeGreaterThan(100);
        },
    );

    it('scatters the turtles when the jet bumps into something, and they can be fetched again', () => {
        // Through every field of jellyfish, without a look.
        const run = createSimulation(specOf(4));
        let now = run.snapshot();
        let most = 0;
        let fetched = false;
        while (now.status === 'running') {
            const before = now;
            now = run.step({
                x: 15 + 9 * Math.sin(now.tick / 25),
                y: 25 + 4 * Math.sin(now.tick / 17),
            });
            const count = (kind: string) =>
                now.entities.filter((one) => one.kind === kind).length;
            // The number on the screen is the length of the line.
            expect(count('friend') + count('friendHome')).toBe(
                now.counters.turtles,
            );
            most = Math.max(most, now.counters.turtles);
            if (
                now.counters.turtles > before.counters.turtles &&
                count('stray') <
                    before.entities.filter(({ kind }) => kind === 'stray')
                        .length
            )
                fetched = true;
        }
        expect(most).toBeGreaterThan(1);
        expect(now.counters.bumps).toBeGreaterThan(0);
        expect(now.counters.lost).toBeGreaterThan(0);
        expect(fetched).toBe(true);
    });

    it('has a model for everything that can be seen', () => {
        const unseen =
            /^(edge|floor|floorUp|ground|lid|lidDown|settler|clock|sea|sky|skyCalm|open|palFar|mirror|deep|everywhere|homeward)$/;
        const models = [1, REEF].flatMap((level) =>
            Object.keys(optionsFor(specOf(level)).models),
        );
        for (const { id } of specOf(1).kinds)
            if (!unseen.test(id)) expect(models).toContain(id);
    });

    describe('the gift of the whale', () => {
        /** Plays a level, for someone with or without the gift. */
        const fly = (level: number, whales: number, play: Player) => {
            const spec = specOf(level);
            const run = createSimulation({
                ...spec,
                counters: { ...spec.counters, whaleTail: whales },
            });
            let now = run.snapshot();
            let highest = 99;
            while (now.status === 'running') {
                now = run.step(play(now, run.order, run.can));
                const jet = now.entities.find(({ kind }) =>
                    kind.startsWith('jet'),
                );
                highest = Math.min(highest, jet?.at.y ?? 99);
            }
            return { ...now, highest };
        };

        it('is won by cutting all the knots, stays with the player, and helps at once', () => {
            expect(game.keeps).toEqual(['whaleTail']);
            const end = fly(REEF, 0, players.slow());
            expect(end.status).toBe('won');
            expect(end.counters.cuts).toBe(KNOTS.length);
            expect(end.counters.whaleTail).toBe(1);
            const { counters } = fly(REEF, 0, players.ace());
            expect(counters.bigLeaps).toBeGreaterThan(1);
            expect(counters.chicks).toBeGreaterThan(5);
        });

        it('shows on the jet from the moment it is given, while the flight waits', () => {
            const run = createSimulation(specOf(REEF));
            const play = players.slow();
            let now = run.snapshot();
            const tails = () =>
                now.entities.some(({ statuses = [] }) =>
                    statuses.includes('tail'),
                );
            while (!now.counters.whaleTail) {
                expect(tails()).toBe(false);
                now = run.step(play(now, run.order, run.can));
            }
            for (let i = 0; i < 60; i++) {
                now = run.step(play(now, run.order, run.can));
                expect(now.state).toBe('rescue1');
            }
            expect(tails()).toBe(true);
        });

        it.each([20, 31])(
            'is given wherever the jet goes after the last knot, at %i, and only once',
            (last) => {
                const order = [...KNOTS].sort(
                    (a, b) => Math.abs(b.y - last) - Math.abs(a.y - last),
                );
                for (const y of [2, 10, 12, 30])
                    for (const whales of [0, 1]) {
                        const end = fly(REEF, whales, (now) => {
                            if (now.state !== 'rescue1')
                                return { x: 15, y: 25 };
                            return order[now.counters.cuts] ?? { x: 15, y };
                        });
                        expect(end.counters.cuts).toBe(KNOTS.length);
                        expect(end.counters.whaleTail).toBe(1);
                    }
            },
        );

        it('frees the whale for whoever cuts the last knot at the last moment', () => {
            let missed = 0;
            let saved = 0;
            // The knots give up after 630 ticks.
            for (let waits = 605; waits < 635; waits++) {
                const run = createSimulation(specOf(REEF));
                let now = run.snapshot();
                let ticks = 0;
                while (now.state !== 'landing') {
                    if (now.state === 'rescue1') ticks++;
                    const { cuts } = now.counters;
                    now = run.step(
                        now.state !== 'rescue1' ||
                            (cuts === KNOTS.length - 1 && ticks < waits)
                            ? { x: 15, y: 25 }
                            : KNOTS[cuts] ?? { x: 15, y: 25 },
                    );
                }
                const all = now.counters.cuts === KNOTS.length;
                expect(now.counters.saved).toBe(all ? 1 : 0);
                if (all) saved++;
                else missed++;
            }
            // Both happened, so the last moment was among them.
            expect(saved).toBeGreaterThan(0);
            expect(missed).toBeGreaterThan(0);
        });

        it('never leaps out of the air', () => {
            const play = players.slow();
            for (let rests = 20; rests < 66; rests += 5) {
                let since = 0;
                const run = createSimulation(specOf(REEF));
                let now = run.snapshot();
                while (now.state !== 'landing') {
                    const was = now;
                    if (now.counters.whaleTail) since++;
                    now = run.step(
                        since
                            ? { x: 15, y: since < rests ? 38 : 2 }
                            : play(now, run.order, run.can),
                    );
                    const jet = was.entities.find(({ kind }) =>
                        kind.startsWith('jet'),
                    );
                    if (now.counters.bigLeaps > was.counters.bigLeaps)
                        // In the waves, and not up in the air.
                        expect(jet?.at.y).toBeGreaterThan(13);
                }
            }
        });

        it('only leaps for whoever dives deep first', () => {
            // Under water, but never deep, and then up at full speed.
            const shallow: Player = ({ tick }) => ({
                x: 15,
                y: tick % 80 < 40 ? 22 : 2,
            });
            const deep: Player = ({ tick }) => ({
                x: 15,
                y: tick % 80 < 40 ? 33 : 2,
            });
            expect(fly(1, 1, shallow).counters.bigLeaps).toBe(0);
            expect(fly(1, 1, deep).counters.bigLeaps).toBeGreaterThan(2);
            expect(fly(1, 0, deep).counters.bigLeaps).toBe(0);
        });

        it.each([1, 3, 4])(
            'opens the sky in level %i, which can be won without it',
            (level) => {
                const without = fly(level, 0, players.ace());
                expect(without.status).toBe('won');
                expect(without.counters.chicks).toBe(0);
                expect(without.highest).toBeGreaterThan(8.9);
                const gifted = fly(level, 1, players.ace());
                expect(gifted.status).toBe('won');
                expect(gifted.counters.chicks).toBeGreaterThan(2);
                expect(gifted.highest).toBeLessThan(5);
                expect(fly(level, 1, players.slow()).status).toBe('won');
            },
        );

        it.each(levels)(
            'never leaves the jet in the sky when something else begins in level %i',
            (level) => {
                const spec = specOf(level);
                // Up and down without a rest, which leaps whenever it can, from many beginnings.
                for (let beat = 30; beat < 60; beat += 3) {
                    const run = createSimulation({
                        ...spec,
                        counters: { ...spec.counters, whaleTail: 1 },
                    });
                    let now = run.snapshot();
                    while (now.status === 'running') {
                        const state = now.state;
                        now = run.step({
                            x: 15,
                            y:
                                state === 'landing'
                                    ? 25
                                    : now.tick % (2 * beat) < beat
                                      ? 40
                                      : 2,
                        });
                        const flyers = now.entities.filter(({ kind }) =>
                            /^(jet|wreck)/.test(kind),
                        );
                        expect(flyers).toHaveLength(1);
                        if (/^(rescue|landing)/.test(now.state ?? ''))
                            expect(flyers[0].kind).not.toBe('jetLeap');
                        if (now.state !== state)
                            expect(flyers[0].at.y).toBeGreaterThan(8.9);
                    }
                }
            },
        );
    });

    it('waits long at the net, and flies on without the whale', () => {
        const run = createSimulation(specOf(REEF));
        const play = players.passer();
        let now = run.snapshot();
        let waits = 0;
        while (now.status === 'running') {
            now = run.step(play(now, run.order, run.can));
            if (now.state === 'rescue1') waits++;
        }
        expect(waits).toBeGreaterThan(500);
        expect(now.counters.whaleTail).toBe(0);
        expect(now.status).toBe('lost');
        expect(reef.rescues).toEqual(['rescue1']);
    });
});
