import { describe, expect, it } from '@jest/globals';
import { createSimulation } from '../../src/gamespec/simulation';
import { playOut } from '../../src/gamespec/trials';
import { agentFor } from './agent';
import { players, situation, specFor } from './bot';
import {
    type Contest,
    REPLAYS,
    TRIES,
    type Verdict,
    again,
    briefing,
    isOver,
    judge,
    judged,
    luckOf,
    newContest,
    onward,
    planAt,
    upgradesFor,
} from './contest';
import {
    DISTANCES,
    GOLD,
    NO_PLAN,
    PICKUPS,
    PLACES,
    type Plan,
    checkPlan,
    describePlan,
    readPlan,
} from './plan';
import { PILLARS, ROOMS, coachRoom, furniture, scout, twistOf } from './room';

const planFrom = (words: string) => readPlan(words).plan;

describe('reading a plan', () => {
    it.each<[string, Partial<Plan>]>([
        [
            'Hide behind a pillar, build totems, back off at 4 hearts',
            { distance: 'medium', place: 'pillar', gold: 'build', careful: 4 },
        ],
        [
            'back off when you have 3 hearts left',
            { careful: 3, place: 'anywhere', distance: 'medium' },
        ],
        ["don't upgrade", { gold: 'build' }],
        ['never upgrade, just build', { gold: 'build' }],
        ["don't rush", { distance: 'far' }],
        ['do not get close', { distance: 'far' }],
        ["don't let the beetles corner you", { distance: 'far' }],
        ['do not grab power-ups', { pickups: 'ignore' }],
        ['stop building totems', { gold: 'save' }],
        ['spend nothing', { gold: 'save' }],
        ["don't save gold", { gold: 'build' }],
        ["don't hide behind the pillars", { place: 'anywhere' }],
        ['stay out of the middle', { place: 'anywhere' }],
        ['leave the middle', { place: 'anywhere' }],
        ['hold your fire', { place: 'anywhere' }],
        ['fire at them from the left', { place: 'anywhere' }],
        [
            'Get close and grab every power up',
            { distance: 'close', pickups: 'grab' },
        ],
        ['never let the slimes get close', { distance: 'far' }],
        ["don't go near the fire", { place: 'anywhere' }],
        ['stay away from the pool, hold the centre', { place: 'middle' }],
        [
            'they are all coming from the top, so stay low at the bottom',
            { place: 'bottom' },
        ],
        ['stand between the fires', { place: 'brazier' }],
        ['stay right near the bonfire', { place: 'brazier' }],
        ['save your gold', { gold: 'save' }],
        [
            'fill all the pads with totems before you upgrade any',
            { gold: 'build' },
        ],
        [
            'stay by your totems and upgrade them',
            { place: 'totems', gold: 'upgrade' },
        ],
        ['ignore the bells', { pickups: 'ignore' }],
        ['power-ups only when it is safe', { pickups: 'safe' }],
        ['never retreat', { distance: 'close', careful: 0 }],
        [
            'Stay near the oil and save the flame for the boss',
            { place: 'barrel', pickups: 'last', gold: 'save' },
        ],
        ['wait for the final wave to take the bell', { pickups: 'last' }],
        ['grab the flame', { place: 'anywhere', pickups: 'grab' }],
        ['keep up the totem building', { gold: 'build' }],
        ['keep your totems alive', { gold: 'build' }],
        ['no totems', { gold: 'save' }],
    ])('hears "%s"', (words, expected) => {
        expect(planFrom(words)).toMatchObject(expected);
    });

    it('says which settings it heard, and hears nothing in small talk', () => {
        expect(readPlan('hold the middle').heard).toEqual(['place']);
        expect(readPlan('good luck in there!')).toEqual({
            plan: NO_PLAN,
            heard: [],
        });
    });

    it('keeps what a timeout does not mention', () => {
        const before = planFrom('fight by the pillar and build totems');
        expect(readPlan('stay by the pool', before).plan).toEqual({
            ...before,
            place: 'pool',
        });
    });

    it('understands every plan that it says back', () => {
        for (const distance of DISTANCES)
            for (const place of PLACES)
                for (const gold of GOLD)
                    for (const pickups of PICKUPS)
                        for (const careful of [0, 4]) {
                            const plan = {
                                distance,
                                place,
                                gold,
                                pickups,
                                careful,
                            };
                            expect(readPlan(describePlan(plan)).plan).toEqual(
                                plan,
                            );
                        }
    });

    it('checks a plan written as JSON', () => {
        expect(checkPlan({ place: 'pool' })).toEqual({
            ...NO_PLAN,
            place: 'pool',
        });
        expect(() => checkPlan({ place: 'roof' })).toThrow('plan.place');
        expect(() => checkPlan({ careful: -1 })).toThrow('plan.careful');
        expect(() => checkPlan({ mood: 'angry' })).toThrow('"mood"');
        expect(() => checkPlan('hide')).toThrow('an object');
    });
});

describe('rooms', () => {
    const rooms = [1, 2, 3, 4, 5].map((room) => situation(7, room));

    it('gives a run four different twists and then the throne', () => {
        const twists = rooms.map(twistOf);
        expect(new Set(twists).size).toBe(ROOMS);
        expect(twists[ROOMS - 1]).toBe('throne');
    });

    it('scouts everyone who comes, and says it in the briefing', () => {
        for (const room of rooms) {
            const spec = coachRoom(room);
            const waves = scout(spec);
            const total = waves
                .flatMap(({ enemies }) => enemies)
                .reduce((sum, { count }) => sum + count, 0);
            expect(total).toBe(
                spec.spawns.filter(({ state, kind }) =>
                    ['moth', 'slime', 'beetle', 'king'].includes(kind),
                ).length,
            );
            const words = briefing({ room, losses: 0, attempt: 0 });
            for (const { side } of waves)
                expect(words).toContain(`mostly from the ${side}`);
        }
    });

    it('has pads everywhere but in the treasure room', () => {
        for (const room of rooms) {
            const hasPads = furniture(coachRoom(room)).some(
                ({ kind }) => kind === 'pad',
            );
            expect(hasPads).toBe(twistOf(room) !== 'treasure');
        }
    });

    it('puts nothing in a pillar, and brings enemies in at the walls', () => {
        for (let seed = 1; seed <= 60; seed++)
            for (let room = 1; room <= ROOMS; room++) {
                const { spawns, kinds } = coachRoom(situation(seed, room));
                for (const { kind, at } of spawns) {
                    if (kind === 'pillar' || kind === 'king') continue;
                    const radius =
                        kinds.find(({ id }) => id === kind)?.radius ?? 0;
                    for (const pillar of PILLARS)
                        expect(
                            Math.hypot(pillar.x - at.x, pillar.y - at.y),
                        ).toBeGreaterThan(radius + 1);
                    if (!['moth', 'slime', 'beetle'].includes(kind)) continue;
                    const toWall = Math.min(at.x, at.y, 18 - at.x, 26 - at.y);
                    expect(toWall).toBeLessThan(1.5);
                }
            }
    });

    it('keeps walkers out of the pillars', () => {
        const spec = coachRoom(rooms[2]);
        const sim = createSimulation(spec);
        const agent = agentFor(() => NO_PLAN, 3);
        let now = sim.snapshot();
        while (now.status === 'running' && now.tick < 500) {
            now = sim.step(agent(now, sim.order, sim.can));
            for (const { kind, at, radius } of now.entities)
                if (['hero', 'slime', 'beetle'].includes(kind))
                    for (const pillar of PILLARS)
                        expect(
                            Math.hypot(pillar.x - at.x, pillar.y - at.y),
                        ).toBeGreaterThan(radius + 0.7);
        }
    });
});

describe('the agent', () => {
    const fight = (plan: Partial<Plan>, luck = 1, seed = 6) =>
        playOut(
            specFor(seed),
            agentFor(() => ({ ...NO_PLAN, ...plan }), luck),
        );

    it('makes the same mistakes with the same luck, and others with more', () => {
        expect(fight({}, 5)).toEqual(fight({}, 5));
        expect(fight({}, 5).end).not.toEqual(fight({}, 6).end);
    });

    it('spends gold only when the plan says so', () => {
        const spec = coachRoom(newContest(3).room);
        const builds = (gold: Plan['gold']) => {
            const sim = createSimulation(spec);
            const agent = agentFor(() => ({ ...NO_PLAN, gold }), 1);
            let now = sim.snapshot();
            for (let i = 0; i < 60; i++)
                now = sim.step(agent(now, sim.order, sim.can));
            return now.entities.some(({ kind }) => kind === 'totem');
        };
        expect(builds('save')).toBe(false);
        expect(builds('build')).toBe(true);
    });

    it('goes where the plan says', () => {
        const spec = specFor(6);
        const usualY = (place: Plan['place']) => {
            const sim = createSimulation(spec);
            const agent = agentFor(() => ({ ...NO_PLAN, place }), 2);
            let now = sim.snapshot();
            let sum = 0;
            for (let i = 0; i < 120; i++) {
                now = sim.step(agent(now, sim.order, sim.can));
                sum +=
                    now.entities.find(({ kind }) => kind === 'hero')?.at.y ?? 0;
            }
            return sum / 120;
        };
        expect(usualY('top') + 4).toBeLessThan(usualY('bottom'));
    });

    it('saves power-ups for the last wave when the plan says so', () => {
        const start = createSimulation(specFor(6)).step();
        const hero = start.entities.find(({ kind }) => kind === 'hero');
        if (!hero) throw new Error('No hero');
        const bell = {
            id: 999,
            kind: 'bell',
            radius: 0.8,
            at: { x: hero.at.x, y: hero.at.y - 6 },
        };
        const now = { ...start, tick: 0, entities: [hero, bell] };
        /** Whether it makes for the bell whatever its luck, not by a slip. */
        const goes = (pickups: Plan['pickups'], state: string) =>
            Array.from({ length: 10 }, (_, luck) =>
                agentFor(() => ({ ...NO_PLAN, pickups }), luck)(
                    { ...now, state },
                    () => {},
                    () => false,
                ),
            ).every((to) => (to?.y ?? hero.at.y) < hero.at.y - 1);
        expect(goes('last', 'wave2')).toBe(false);
        expect(goes('last', 'wave3')).toBe(true);
        expect(goes('grab', 'wave2')).toBe(true);
    });

    it('wins far more often when it is coached', () => {
        const wins = (name: keyof typeof players) =>
            Array.from({ length: 8 }, (_, i) =>
                playOut(specFor(i + 1), players[name](i + 1)),
            ).filter(({ result }) => result === 'won').length;
        expect(wins('coached')).toBeGreaterThan(wins('no plan') + 1);
    });
});

describe('a run', () => {
    const start = newContest(3);

    it('changes the plan at the tick of a timeout', () => {
        const [first, second] = [
            { from: 0, plan: NO_PLAN },
            { from: 40, plan: planFrom('stay by the pool') },
        ];
        expect(planAt([first, second], 39)).toBe(first.plan);
        expect(planAt([first, second], 40)).toBe(second.plan);
    });

    it('starts each room with full hearts, and keeps the gold', () => {
        const spec = coachRoom(start.room);
        const { end, result } = playOut(
            spec,
            agentFor(() => planFrom('hold the middle, build totems'), 1),
        );
        expect(result).toBe('won');
        const next = onward(start, end, upgradesFor(start)[0]);
        expect(next.room).toMatchObject({
            room: 2,
            gold: end.counters.gold,
        });
        const hero = createSimulation(coachRoom(next.room))
            .snapshot()
            .entities.find(({ kind }) => kind === 'hero');
        expect(hero?.health).toBeGreaterThanOrEqual(12);
        expect(hero?.health).toBeLessThanOrEqual(16);
    });

    it('gives another try with new luck in the same room, until the last', () => {
        let contest: Contest = start;
        for (let losses = 1; losses < TRIES; losses++) {
            expect(isOver(contest, false)).toBe(false);
            const next = again(contest);
            expect(next.room).toBe(contest.room);
            expect(luckOf(next)).not.toBe(luckOf(contest));
            contest = next;
        }
        expect(isOver(contest, false)).toBe(true);
        expect(isOver(contest, true)).toBe(false);
    });

    it('judges a plan against no plan, with the same luck for both', () => {
        const finish = (plan: Plan) => {
            const work = judge(start, [{ from: 0, plan }]);
            let next = work.next();
            while (!next.done) next = work.next();
            return next.value;
        };
        const same = finish(NO_PLAN);
        expect(same.fights).toBe(REPLAYS);
        expect(same.planned).toBe(same.unplanned);
    });

    it('tells the plan from the performance', () => {
        const verdict: Verdict = {
            fights: 6,
            planned: 5,
            unplanned: 2,
            hearts: 5,
        };
        expect(judged(verdict, 0)).toEqual({
            plan: 'A great read of the room.',
            agent: 'Your agent let you down. It usually wins with this plan.',
        });
        expect(judged(verdict, 9).agent).toContain('better than usual');
        expect(judged({ ...verdict, planned: 1 }, 3)).toEqual({
            plan: 'Your agent does better here on its own.',
            agent: 'Your agent saved you. It usually loses with this plan.',
        });
    });
});
