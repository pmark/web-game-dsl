import { describe, expect, it } from '@jest/globals';
import { type Spot, createFlight } from '../../src/gamespec/flight';
import { createSimulation } from '../../src/gamespec/simulation';
import { type Player, playOut } from '../../src/gamespec/trials';
import { players } from './bot';
import { plan } from './course';
import { options } from './game';
import { LEVELS, PEOPLE, specFor } from './spec';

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
            expect(playOut(specFor(level), players.hoops()).result).toBe(
                'lost',
            );
        },
    );

    it('flies on as soon as everyone is aboard, and waits long for whoever is slow', () => {
        const quick = stops(1, players.ace());
        const never = stops(1, players.hoops());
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

    it.each(['ace', 'hoops'] as const)(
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
                    .filter(({ kind }) => /hoop|person|trouble/.test(kind))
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

    it('has a model for everything that can be seen', () => {
        const unseen =
            /^(edge|floor|floorUp|ground|lid|lidDown|settler|clock|sea|sky|open)$/;
        for (const { id } of specFor(1).kinds)
            if (!unseen.test(id))
                expect(Object.keys(options.models)).toContain(id);
    });
});
