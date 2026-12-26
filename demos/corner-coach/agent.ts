/**
 * The one who fights. It follows a plan as well as it can: it sees the room a
 * few times a second, misjudges a little, and gets some calls wrong. The same
 * seed makes the same mistakes, so two plans can be compared fairly.
 */
import { randomFrom } from '../../src/gamespec/random.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import type { Player } from '../../src/gamespec/trials.js';
import type { Plan } from './plan.js';
import { PILLARS, WAVES } from './room.js';
import { ARENA, PICKUPS, PRICES } from './rules.js';

/** Ticks between two looks at the room, about a third of a second. */
const REACTION = 4;
/** How far off its judgement of a spot can be. */
const SLIP = 0.5;
const DIRECTIONS = 16;
const STEP = 1.8;
/** What it wants between itself and the nearest enemy. */
const ROOM_TO_KEEP = { close: 2, medium: 3.6, far: 5.6 } as const;
/** It shoots at whatever is nearer than this. */
const RANGE = 8;

const FOES = new Set(['moth', 'slime', 'slimelet', 'beetle', 'king', 'coal']);
const WANTED = new Set<string>(PICKUPS);
type Entity = GameSnapshot['entities'][number];

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function nearest<T extends { at: Point }>(all: readonly T[], to: Point) {
    let best: T | undefined;
    for (const one of all)
        if (!best || gap(one.at, to) < gap(best.at, to)) best = one;
    return best;
}

/** Whether a pillar stands between two points. */
function blocks(pillar: Point, from: Point, to: Point) {
    const x = to.x - from.x;
    const y = to.y - from.y;
    const along =
        ((pillar.x - from.x) * x + (pillar.y - from.y) * y) /
        (x * x + y * y || 1);
    if (along < 0 || along > 1) return false;
    return gap(pillar, { x: from.x + x * along, y: from.y + y * along }) < 1.2;
}

/** Where the plan wants the fight to be, seen from where the agent is. */
export function anchorOf(
    { place }: Plan,
    hero: Point,
    entities: readonly Entity[],
): Point | undefined {
    const { width, height } = ARENA;
    const of = (...kinds: string[]) =>
        nearest(
            entities.filter(({ kind }) => kinds.includes(kind)),
            hero,
        )?.at;
    switch (place) {
        case 'anywhere':
            return undefined;
        case 'middle':
            return { x: width / 2, y: height / 2 };
        case 'top':
            return { x: width / 2, y: 5 };
        case 'bottom':
            return { x: width / 2, y: height - 6 };
        case 'left':
            return { x: 3, y: height / 2 };
        case 'right':
            return { x: width - 3, y: height / 2 };
        case 'pillar':
            return nearest(
                PILLARS.map((at) => ({ at })),
                hero,
            )?.at;
        case 'totems':
            return of('tower', 'totem') ?? of('pad');
        case 'barrel':
            return of('barrel', 'oil');
        default:
            return of(place);
    }
}

/** `coach` gives the plan at a tick, because a timeout can change it. */
export function agentFor(coach: (tick: number) => Plan, seed: number): Player {
    let to: Point | undefined;
    return (now, order, can) => {
        if (now.tick % REACTION) return to;
        const { entities, counters, tick } = now;
        const hero = entities.find(({ kind }) => kind === 'hero');
        if (!hero) return undefined;
        const plan = coach(tick);
        const random = randomFrom(seed, 'judgement', tick);
        const foes = entities.filter(({ kind }) => FOES.has(kind));
        const hurt = (hero.health ?? 0) <= plan.careful;
        const keep = ROOM_TO_KEEP[hurt ? 'far' : plan.distance];
        const anchor = anchorOf(plan, hero.at, entities);
        const threat = nearest(foes, hero.at);
        const calm = !threat || gap(threat.at, hero.at) > 6;
        const prizes =
            plan.pickups === 'grab' ||
            (plan.pickups === 'safe' && calm) ||
            (plan.pickups === 'last' && now.state === WAVES[2])
                ? entities.filter(({ kind }) => WANTED.has(kind))
                : [];
        const prize = nearest(prizes, hero.at);

        function cost(at: Point) {
            let total = 0;
            let close = Number.POSITIVE_INFINITY;
            for (const foe of foes) {
                const between = gap(at, foe.at) - foe.radius - 0.8;
                close = Math.min(close, between);
                total += 1.2 / Math.max(0.2, between) ** 2;
                if (between < keep) total += 0.5 * (keep - between);
            }
            // Out of reach, it can't shoot.
            if (foes.length > 0 && close > RANGE - 2)
                total += 0.5 * (close - RANGE + 2);
            // Fire can't hurt it by itself, but oil that is alight can.
            for (const { kind, at: spot, radius, statuses } of entities) {
                if (kind !== 'spit' && kind !== 'oil') continue;
                const between = gap(at, spot) - radius - 0.8;
                if (between < 0.4)
                    total += statuses?.includes('burning') ? 3 : 1;
            }
            // Behind a pillar, nothing that spits can see it.
            if (plan.place === 'pillar')
                for (const foe of foes)
                    if (
                        gap(at, foe.at) < 12 &&
                        !PILLARS.some((pillar) => blocks(pillar, at, foe.at))
                    )
                        total += 0.25;
            // Corners are where agents die.
            const edge = Math.min(
                at.x,
                at.y,
                ARENA.width - at.x,
                ARENA.height - at.y,
            );
            if (edge < 3) total += 0.35 * (3 - edge);
            if (anchor) total += 0.55 * Math.max(0, gap(at, anchor) - 3);
            else
                total +=
                    0.05 * gap(at, { x: ARENA.width / 2, y: ARENA.height / 2 });
            if (prize) total += 0.6 * gap(at, prize.at);
            return total + SLIP * random.next();
        }

        let best = hero.at;
        let least = cost(hero.at);
        for (let i = 0; i < DIRECTIONS; i++) {
            const angle = (i / DIRECTIONS) * Math.PI * 2;
            const at = {
                x: hero.at.x + Math.cos(angle) * STEP,
                y: hero.at.y + Math.sin(angle) * STEP,
            };
            const isIn =
                at.x > 0.8 &&
                at.y > 0.8 &&
                at.x < ARENA.width - 0.8 &&
                at.y < ARENA.height - 0.8;
            if (!isIn || PILLARS.some((pillar) => gap(pillar, at) < 1.8))
                continue;
            const total = cost(at);
            if (total >= least) continue;
            least = total;
            best = at;
        }
        to = best;

        // Gold goes to whatever is nearest to where the plan wants to be.
        const home = anchor ?? hero.at;
        const pad = nearest(
            entities.filter(({ kind }) => kind === 'pad'),
            home,
        );
        const totem = nearest(
            entities.filter(({ kind }) => kind === 'totem'),
            home,
        );
        const build = pad && { command: 'build', target: pad.id };
        const upgrade = totem && { command: 'upgrade', target: totem.id };
        if (plan.gold === 'build' && build) {
            if (can(build)) order(build);
        } else if (plan.gold !== 'save') {
            if (upgrade && (plan.gold === 'upgrade' || !build)) {
                if (counters.gold >= PRICES.upgrade && can(upgrade))
                    order(upgrade);
            } else if (build && can(build)) order(build);
        }
        return to;
    };
}
