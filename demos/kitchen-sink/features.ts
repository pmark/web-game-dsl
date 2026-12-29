/**
 * The engine features a run of Kitchen Sink can show. The page ticks each one
 * off when it happens in play, and the tests check that it can happen.
 * Each `seen` compares two consecutive snapshots and nothing else.
 */
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import type { Kind } from './game.js';

type Entity = GameSnapshot['entities'][number];
type Feature = Readonly<{
    family: string;
    label: string;
    seen(before: GameSnapshot, after: GameSnapshot): boolean;
}>;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const of = ({ entities }: GameSnapshot, kind: Kind) =>
    entities.filter((entity) => entity.kind === kind);

/** Entities of `kind` present in `from` but not in `other`. */
function only(from: GameSnapshot, other: GameSnapshot, kind: Kind) {
    const ids = new Set(other.entities.map(({ id }) => id));
    return of(from, kind).filter(({ id }) => !ids.has(id));
}
const born = (before: GameSnapshot, after: GameSnapshot, kind: Kind) =>
    only(after, before, kind);
const gone = (before: GameSnapshot, after: GameSnapshot, kind: Kind) =>
    only(before, after, kind);

/** Pairs of the same entity in both snapshots. */
function kept(before: GameSnapshot, after: GameSnapshot, kind: Kind) {
    const later = new Map(after.entities.map((entity) => [entity.id, entity]));
    return of(before, kind).flatMap((old): [Entity, Entity][] => {
        const now = later.get(old.id);
        return now ? [[old, now]] : [];
    });
}

const health = (snapshot: GameSnapshot) => of(snapshot, 'sponge')[0]?.health;

/** Something of `kind` moved toward (1) or away from (-1) an old `target`. */
const steers = (
    before: GameSnapshot,
    after: GameSnapshot,
    kind: Kind,
    target: Kind,
    sign: 1 | -1,
) =>
    kept(before, after, kind).some(([old, now]) =>
        of(before, target).some(
            ({ at }) => sign * (gap(old.at, at) - gap(now.at, at)) > 0.05,
        ),
    );

const bounces = (after: GameSnapshot, axis: 'x' | 'y') =>
    of(after, 'marble').some(({ at, radius }) =>
        of(after, 'cup').some(
            (cup) =>
                gap(at, cup.at) <= radius + cup.radius &&
                Math.abs(at[axis] - cup.at[axis]) > radius,
        ),
    );

/** A cork is where the sponge would be, a long way from where it was. */
const dodged = (before: GameSnapshot, after: GameSnapshot) =>
    kept(before, after, 'cork').some(
        ([old, now]) =>
            gap(old.at, now.at) > 2 &&
            of(before, 'sponge').some(({ at }) => gap(at, now.at) < 1),
    );

const has = (entity: Entity, status: string) =>
    entity.statuses?.includes(status) ?? false;

export const features: readonly Feature[] = [
    {
        family: 'Movement',
        label: 'Pointer: the sponge goes where the joystick points',
        seen: (a, b) =>
            kept(a, b, 'sponge').some(([old, now]) => gap(old.at, now.at) > 0),
    },
    {
        family: 'Movement',
        label: 'Patrol: the duck paddles side to side',
        seen: (a, b) =>
            kept(a, b, 'duck').some(([old, now]) => now.at.x < old.at.x),
    },
    {
        family: 'Movement',
        label: 'Seek: grease comes for the sponge',
        seen: (a, b) => steers(a, b, 'grease', 'sponge', 1),
    },
    {
        family: 'Movement',
        label: 'Flee: droplets run from the sponge',
        seen: (a, b) =>
            kept(a, b, 'droplet').some(([old, now]) =>
                of(a, 'sponge').some(
                    ({ at }) =>
                        gap(old.at, at) <= 3.5 &&
                        gap(now.at, at) > gap(old.at, at),
                ),
            ),
    },
    {
        family: 'Contact',
        label: 'Remove: wiping up a droplet',
        seen: (a, b) =>
            gone(a, b, 'droplet').length > 0 &&
            b.counters.spots < a.counters.spots,
    },
    {
        family: 'Contact',
        label: 'Damage: the sponge gets hurt',
        seen: (a, b) => (health(b) ?? 0) < (health(a) ?? 0),
    },
    {
        family: 'Contact',
        label: 'Bounce on x: a marble hits a cup',
        seen: (_, b) => bounces(b, 'x'),
    },
    {
        family: 'Contact',
        label: 'Bounce on y: a marble hits a cup',
        seen: (_, b) => bounces(b, 'y'),
    },
    {
        family: 'Launch',
        label: 'Launch: the sponge kicks a cork',
        seen: (a, b) =>
            kept(a, b, 'cork').some(
                ([old, now]) =>
                    gap(old.at, now.at) > 0.7 &&
                    of(a, 'sponge').some(
                        (sponge) =>
                            gap(sponge.at, old.at) <=
                            sponge.radius + old.radius,
                    ),
            ),
    },
    {
        family: 'Launch',
        label: 'Friction: a cork glides to a stop',
        seen: (a, b) =>
            kept(a, b, 'cork').some(([old, now]) => {
                const moved = gap(old.at, now.at);
                return moved > 0 && moved < 0.04;
            }),
    },
    {
        family: 'Contact',
        label: 'Push: a cup is solid, so grease goes around',
        seen: (a, b) =>
            of(b, 'cup').some((cup) =>
                kept(a, b, 'grease').some(
                    ([old, now]) =>
                        Math.abs(
                            gap(now.at, cup.at) - now.radius - cup.radius,
                        ) < 1e-6 && gap(old.at, now.at) > 0,
                ),
            ),
    },
    {
        family: 'Contact',
        label: 'Knockback: a burst throws the sponge',
        // Farther than it can walk in one tick, and not by trading places.
        seen: (a, b) =>
            !dodged(a, b) &&
            kept(a, b, 'sponge').some(
                ([old, now]) => gap(old.at, now.at) > 0.6,
            ),
    },
    {
        family: 'Proximity',
        label: 'Enter: soap heals when you reach it',
        seen: (a, b) => (health(b) ?? 0) > (health(a) ?? 0),
    },
    {
        family: 'Proximity',
        label: 'Leave: soap is used up when you go',
        seen: (a, b) => gone(a, b, 'soap').length > 0,
    },
    {
        family: 'Emitters',
        label: 'Aimed at the nearest: bubbles',
        seen: (a, b) => born(a, b, 'bubble').length > 0,
    },
    {
        family: 'Emitters',
        label: 'On a cooldown: the duck lays a tablet',
        seen: (a, b) => born(a, b, 'tablet').length > 0,
    },
    {
        family: 'Emitters',
        label: 'Homing on the first in range: fizz',
        seen: (a, b) =>
            steers(a, b, 'fizz', 'grease', 1) ||
            steers(a, b, 'fizz', 'clog', 1),
    },
    {
        family: 'Emitters',
        label: 'Chance and place: a sparkle turns up somewhere',
        seen: (a, b) =>
            b.tick % 120 === 0 &&
            born(a, b, 'sparkle').some(({ at }) =>
                (['grease', 'clog'] as const).every((kind) =>
                    of(a, kind).every((old) => gap(old.at, at) > 1.5),
                ),
            ),
    },
    {
        family: 'Drops',
        label: 'On defeat: grease leaves a droplet',
        seen: (a, b) =>
            gone(a, b, 'grease').length > 0 && born(a, b, 'droplet').length > 0,
    },
    {
        family: 'Drops',
        label: 'On expiry: a gurgle becomes the clog',
        seen: (a, b) => born(a, b, 'clog').length > 0,
    },
    {
        family: 'Drops',
        label: 'On removal: a tablet launches fizz',
        seen: (a, b) => born(a, b, 'fizz').length > 0,
    },
    {
        family: 'Drops',
        label: 'Chain reaction: a splash bursts another soda',
        seen: (a, b) =>
            gone(a, b, 'soda').some((soda) =>
                of(a, 'splash').some(
                    (splash) =>
                        gap(soda.at, splash.at) <= soda.radius + splash.radius,
                ),
            ),
    },
    {
        family: 'Tags',
        label: 'One rule for anything greasy: a splash foams a pan',
        seen: (a, b) =>
            kept(a, b, 'pan').some(
                ([old, now]) => !has(old, 'fizzy') && has(now, 'fizzy'),
            ),
    },
    {
        family: 'Statuses',
        label: 'Damage over time: foam eats away at grease',
        seen: (a, b) =>
            (['grease', 'pan', 'clog'] as const).some((kind) =>
                kept(a, b, kind).some(
                    ([old, now]) =>
                        has(old, 'fizzy') &&
                        (now.health ?? 0) < (old.health ?? 0),
                ),
            ),
    },
    {
        family: 'Statuses',
        label: 'Slowed: grease sticks to the sponge',
        seen: (a, b) =>
            kept(a, b, 'sponge').some(
                ([old, now]) => !has(old, 'greased') && has(now, 'greased'),
            ),
    },
    {
        family: 'Statuses',
        label: 'Clear: the whirlpool rinses off the suds',
        seen: (a, b) =>
            of(b, 'swirl').length > 0 &&
            b.status === 'won' &&
            kept(a, b, 'sponge').some(
                ([old, now]) => has(old, 'sudsy') && !has(now, 'sudsy'),
            ),
    },
    {
        family: 'Statuses',
        label: 'Size: a tablet makes the sponge swell',
        seen: (a, b) =>
            kept(a, b, 'sponge').some(([old, now]) => now.radius > old.radius),
    },
    {
        family: 'Statuses',
        label: 'Slippery: grease makes a cork slide farther',
        seen: (a, b) =>
            kept(a, b, 'cork').some(
                ([old, now]) => has(old, 'oily') && gap(old.at, now.at) > 0,
            ),
    },
    {
        family: 'Triggers',
        label: 'Spawn on a hit: fizz knocks a sparkle off the clog',
        seen: (a, b) =>
            born(a, b, 'sparkle').some((sparkle) =>
                of(a, 'clog').some(({ at }) => gap(at, sparkle.at) < 0.2),
            ),
    },
    {
        family: 'Links',
        label: 'Follow: a duckling trails the duck',
        seen: (a, b) => steers(a, b, 'duckling', 'duck', 1),
    },
    {
        family: 'Links',
        label: 'Join: a stray duckling lines up behind the other',
        seen: (a, b) =>
            of(a, 'stray').length > 0 &&
            of(b, 'stray').length === 0 &&
            of(b, 'duckling').length > of(a, 'duckling').length,
    },
    {
        family: 'Links',
        label: 'Mount and turns: foam swings round behind the duck as it turns',
        seen: (a, b) =>
            kept(a, b, 'duck').some(
                ([old, now]) => old.heading !== now.heading,
            ) && kept(a, b, 'wake').some(([old, now]) => old.at.y !== now.at.y),
    },
    {
        family: 'Links',
        label: 'Orbit: gunk circles the clog',
        seen: (a, b) =>
            of(a, 'clog').length > 0 &&
            kept(a, b, 'gunk').some(([old, now]) => gap(old.at, now.at) > 0.1),
    },
    {
        family: 'Links',
        label: 'Return: lost gunk grows back',
        seen: (a, b) =>
            of(a, 'clog').length > 0 && born(a, b, 'gunk').length > 0,
    },
    {
        family: 'Power-ups',
        label: 'Emitter: a tablet gives the sponge a second shooter',
        seen: (a, b) =>
            of(a, 'sponge').some((sponge) => has(sponge, 'sudsy')) &&
            born(a, b, 'bubble').length > 1,
    },
    {
        family: 'Power-ups',
        label: 'Carries: suds circle the sponge for a while',
        seen: (a, b) =>
            gone(a, b, 'suds').length > 0 && of(b, 'sponge').length > 0,
    },
    {
        family: 'Power-ups',
        label: 'Movement: suds scare grease away',
        seen: (a, b) =>
            kept(a, b, 'grease').some(
                ([old, now]) =>
                    has(old, 'scared') &&
                    of(a, 'sponge').some(
                        ({ at }) => gap(now.at, at) > gap(old.at, at),
                    ),
            ),
    },
    {
        family: 'Commands',
        label: 'Become: soap turns into a tablet when you pay',
        seen: (a, b) =>
            a.entities.some(
                ({ id, kind }) =>
                    kind === 'soap' &&
                    of(b, 'tablet').some((tablet) => tablet.id === id),
            ),
    },
    {
        family: 'Commands',
        label: 'Swap: the sponge trades places with a cork',
        seen: dodged,
    },
    {
        family: 'Waves',
        label: 'Spawn in a state: soap for the finale',
        seen: (a, b) => b.state === 'clog' && born(a, b, 'soap').length > 0,
    },
    {
        family: 'Waves',
        label: 'Count: the drain opens once there is a whirlpool',
        seen: (a, b) => a.state === 'clog' && b.state === 'rinse',
    },
    {
        family: 'Paths',
        label: 'Droplets trickle towards the plughole',
        seen: (a, b) =>
            of(b, 'droplet').some(({ id, at }) => {
                const old = of(a, 'droplet').find((entity) => entity.id === id);
                return at.x === 9 && old?.at.x === 9 && at.y > old.at.y;
            }),
    },
    {
        family: 'Timers',
        label: 'Repeating: the clock counts seconds',
        seen: (a, b) => b.counters.seconds > a.counters.seconds,
    },
    {
        family: 'Counters',
        label: 'Times a counter: each spot in a row is worth more',
        seen: (a, b) =>
            b.counters.streak >= 2 &&
            b.counters.streak > a.counters.streak &&
            b.counters.score >= a.counters.score + 10,
    },
    {
        family: 'Counters',
        label: 'Set a counter: a hit on the sponge ends the streak',
        seen: (a, b) => a.counters.streak > 0 && b.counters.streak === 0,
    },
    {
        family: 'Timers',
        label: 'One-shot: the dinner rush',
        seen: (a, b) => b.counters.rush > a.counters.rush,
    },
    {
        family: 'Timers',
        label: 'On a target, in one state: the drain rinses the sponge',
        seen: (a, b) =>
            b.state === 'clog' &&
            kept(a, b, 'sponge').some(
                ([old, now]) => !has(old, 'fresh') && has(now, 'fresh'),
            ) &&
            of(b, 'soap').every(
                (soap) => gap(soap.at, of(b, 'sponge')[0]?.at ?? soap.at) > 2,
            ),
    },
    {
        family: 'States',
        label: 'Counter at zero: the plug comes loose',
        seen: (a, b) => a.state === 'scrub' && b.state === 'pull',
    },
    {
        family: 'States',
        label: 'Contact only in one state: pulling the plug',
        seen: (a, b) => b.counters.pulled > a.counters.pulled,
    },
    {
        family: 'States',
        label: 'From any state: the sponge wears out',
        seen: (a, b) => a.state !== 'worn' && b.state === 'worn',
    },
    {
        family: 'Outcomes',
        label: 'Won: down the drain',
        seen: (a, b) => a.status !== 'won' && b.status === 'won',
    },
    {
        family: 'Outcomes',
        label: 'Lost: worn out, or out of time',
        seen: (a, b) => a.status !== 'lost' && b.status === 'lost',
    },
];
