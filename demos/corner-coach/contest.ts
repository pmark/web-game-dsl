/**
 * What happens around the fights: a run of five rooms, and how much of each
 * result was the coach's plan. It has no clock or page of its own.
 */
import { randomFrom } from '../../src/gamespec/random.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { RoomPlan, Upgrade } from '../cinder-keep/game.js';
import { newRun, newSave, nextRoom, offers } from '../cinder-keep/run.js';
import { agentFor } from './agent.js';
import { NO_PLAN, type Plan } from './plan.js';
import {
    FACTS,
    ROOMS,
    TWISTS,
    type Twist,
    coachRoom,
    furniture,
    scout,
    twistOf,
} from './room.js';

/** Lost fights that end a run. */
export const TRIES = 3;

/** A plan and the tick it began at. A timeout adds a second one. */
export type Script = readonly Readonly<{ from: number; plan: Plan }>[];

export const planAt = (script: Script, tick: number): Plan =>
    script.reduce(
        (now, { from, plan }) => (from <= tick ? plan : now),
        NO_PLAN,
    );

export type Contest = Readonly<{
    room: RoomPlan;
    /** Fights lost so far. */
    losses: number;
    /** Fights fought in this room, which gives the agent new luck in each. */
    attempt: number;
}>;

export const newContest = (seed: number): Contest => ({
    room: newRun(seed),
    losses: 0,
    attempt: 0,
});

/** The agent's luck in the next fight. */
export const luckOf = ({ room, attempt }: Contest): number =>
    Math.floor(
        randomFrom(room.seed, 'luck', room.room, attempt).next() * 1_000_000,
    );

export const upgradesFor = ({ room }: Contest): Upgrade[] =>
    offers(room, newSave);

/** After a win. Every room starts with full hearts, and gold is kept. */
export function onward(
    contest: Contest,
    end: GameSnapshot,
    choice: Upgrade,
): Contest {
    const room = nextRoom(contest.room, end, choice);
    return {
        ...contest,
        // The room never gives more hearts than are full.
        room: { ...room, health: Number.MAX_SAFE_INTEGER },
        attempt: 0,
    };
}

/** After a loss. The room is the same, and starts as it did before. */
export const again = (contest: Contest): Contest => ({
    ...contest,
    losses: contest.losses + 1,
    attempt: contest.attempt + 1,
});

export const isOver = (contest: Contest, won: boolean): boolean =>
    won ? contest.room.room >= ROOMS : contest.losses + 1 >= TRIES;

/** How often each of two plans wins the same room. */
export type Verdict = Readonly<{
    /** Fights so far with the coach's plan, and how many of them it won. */
    fights: number;
    planned: number;
    /** Wins in as many fights by an agent that got no plan. */
    unplanned: number;
    /** The usual hearts left after a win with the plan. */
    hearts: number;
}>;
/** Fights with each plan. */
export const REPLAYS = 6;

const heartsOf = ({ entities }: GameSnapshot) =>
    entities.find(({ kind }) => kind === 'hero')?.health ?? 0;

/**
 * Fights the same room again and again, with the plan and without, so that the
 * plan can be told apart from the agent's luck. Both agents get the same luck.
 * It yields after each tick, so a page can spread the work over many frames.
 */
export function* judge(
    contest: Contest,
    script: Script,
): Generator<Verdict, Verdict> {
    const spec = coachRoom(contest.room);
    const blank: Script = [{ from: 0, plan: NO_PLAN }];
    let verdict: Verdict = { fights: 0, planned: 0, unplanned: 0, hearts: 0 };
    const left: number[] = [];
    for (let i = 0; i < REPLAYS; i++) {
        const luck = luckOf({ ...contest, attempt: 100 + i });
        const wins: boolean[] = [];
        for (const plans of [script, blank]) {
            const agent = agentFor((tick) => planAt(plans, tick), luck);
            const sim = createSimulation(spec);
            let now = sim.snapshot();
            while (now.status === 'running') {
                now = sim.step(agent(now, sim.order, sim.can));
                yield verdict;
            }
            const won = now.status === 'won';
            if (won && plans === script) left.push(heartsOf(now));
            wins.push(won);
        }
        left.sort((a, b) => a - b);
        verdict = {
            fights: i + 1,
            planned: verdict.planned + Number(wins[0]),
            unplanned: verdict.unplanned + Number(wins[1]),
            hearts: left[Math.floor(left.length / 2)] ?? 0,
        };
        yield verdict;
    }
    return verdict;
}

/** Tells a coach how much of the result was the plan, and how much the agent. */
export function judged(
    { fights, planned, unplanned, hearts }: Verdict,
    /** Hearts left at the end of the real fight, or 0 for a loss. */
    left: number,
): Readonly<{ plan: string; agent: string }> {
    const better = planned - unplanned;
    const plan =
        better >= 2
            ? 'A great read of the room.'
            : better >= 1
              ? 'Your plan helped.'
              : better === 0
                  ? 'Your plan made no difference here.'
                  : 'Your agent does better here on its own.';
    const often = planned * 2 >= fights;
    const agent =
        left === 0
            ? often
                ? 'Your agent let you down. It usually wins with this plan.'
                : 'Your agent did what it could with this plan.'
            : !often
              ? 'Your agent saved you. It usually loses with this plan.'
              : left > hearts
                  ? 'Your agent fought better than usual.'
                  : left < hearts
                      ? 'Your agent was sloppier than usual.'
                      : 'Your agent fought as well as usual.';
    return { plan, agent };
}

/** What a coach has to go on, in words. A language model can plan from it. */
export function briefing({ room }: Contest): string {
    const spec = coachRoom(room);
    const { name, about } = TWISTS[twistOf(room)];
    const waves = scout(spec);
    const seen = new Set(
        waves.flatMap(({ enemies }) => enemies.map(({ kind }) => kind)),
    );
    const things = furniture(spec).map(
        ({ kind, at }) => `${kind} at ${at.x}, ${at.y}`,
    );
    const { health } = spec.spawns.find(({ kind }) => kind === 'hero') ?? {};
    return [
        `Room ${room.room} of ${ROOMS}, ${name}. ${about}`,
        ...waves.map(
            ({ enemies, side }, i) =>
                `Wave ${i + 1}, mostly from the ${side}: ${enemies
                    .map(({ kind, count }) => `${count} ${kind}`)
                    .join(', ')}.`,
        ),
        ...[...seen].map((kind) => `${kind}: ${FACTS[kind]}`),
        `In the room, 18 wide and 26 tall: ${things.join('; ')}.`,
        `Your agent has ${health} hearts and ${room.gold} gold. A totem costs 8 and an upgrade to it 15.`,
        `Upgrades: ${room.upgrades.join(', ') || 'none yet'}.`,
    ].join('\n');
}

/** A sensible plan for each kind of room, for a page that plays by itself. */
const USUAL: Readonly<Record<Twist, Partial<Plan>>> = {
    crowd: { place: 'middle', gold: 'build', pickups: 'grab' },
    spitters: { place: 'pillar', gold: 'build' },
    bonfire: { place: 'brazier', gold: 'build', pickups: 'grab' },
    treasure: { place: 'middle', pickups: 'grab' },
    rush: { place: 'middle', distance: 'close', pickups: 'grab' },
    throne: { place: 'middle', gold: 'build' },
};
export const usualPlan = ({ room }: Contest): Plan => ({
    ...NO_PLAN,
    ...USUAL[twistOf(room)],
});
