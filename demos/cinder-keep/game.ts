import { randomFrom } from '../../src/gamespec/random.js';
/**
 * Cinder Keep: a run of five rooms built from Tinderbox's rules.
 *
 * This file only makes specs. `keepRoom` turns a run into the next room, and
 * `run.ts` carries health, gold and upgrades from one room to the next.
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type {
    ContactEffect,
    EntityKind,
    GameSpec,
    Spawn,
} from '../../src/gamespec/spec.js';
import { ARENA, PICKUPS, type Power, powers, room } from '../tinderbox/game.js';

export { ARENA, TICKS_PER_SECOND } from '../tinderbox/game.js';

export const ROOMS = 5;
export const HEALTH = 12;
export const STARTING_GOLD = 8;
export const WAVES = ['wave1', 'wave2', 'wave3'] as const;

type Boost = 'heart' | 'quick' | 'heavy' | 'swift' | 'masonry';
export type Upgrade = Power | Boost;

type Offer = Readonly<{
    name: string;
    about: string;
    /** Only offered with one of these, because it does nothing alone. */
    needs?: readonly Upgrade[];
    /** Not offered until a run has unlocked it. */
    locked?: true;
}>;

const offer = (power: Power): Offer => ({
    name: powers[power].name,
    about: powers[power].about,
});

export const upgrades: Record<Upgrade, Offer> = {
    oil: offer('oil'),
    ember: offer('ember'),
    frost: offer('frost'),
    volatile: { ...offer('volatile'), needs: ['ember', 'fireball'] },
    fox: offer('fox'),
    fireball: offer('fireball'),
    iceball: { ...offer('iceball'), locked: true },
    heart: { name: 'Stout heart', about: 'Four more hearts, filled now.' },
    quick: { name: 'Quick hands', about: 'You shoot faster.' },
    heavy: {
        name: 'Heavy shots',
        about: 'Your shots and totems hit twice as hard.',
    },
    swift: { name: 'Swift boots', about: 'You move faster.' },
    masonry: { name: 'Stonemason', about: 'Totems are far sturdier.' },
};
export const allUpgrades = Object.keys(upgrades) as Upgrade[];
/** The upgrade that a saved unlock adds, and the room to clear for it. */
export const UNLOCK = { upgrade: 'iceball', room: 3 } as const;

/** Everything a room needs to know about the run so far. */
export type RoomPlan = Readonly<{
    seed: number;
    /** 1 to `ROOMS`. */
    room: number;
    health: number;
    gold: number;
    upgrades: readonly Upgrade[];
}>;

const isPower = (upgrade: Upgrade): upgrade is Power => upgrade in powers;

export const fullHealth = (chosen: readonly Upgrade[]) =>
    HEALTH + (chosen.includes('heart') ? 4 : 0);

// ---------------------------------------------------------------- encounters

type Enemy = 'moth' | 'slime' | 'beetle';

/** What each enemy uses of a room's budget, and the first room it is in. */
const ENEMIES: Record<Enemy, Readonly<{ cost: number; from: number }>> = {
    moth: { cost: 2, from: 1 },
    slime: { cost: 3, from: 1 },
    beetle: { cost: 5, from: 2 },
};
const enemyKinds = Object.keys(ENEMIES) as Enemy[];

/** Budget for each room. The last one also has the boss. */
const BUDGETS = [40, 70, 108, 148, 136] as const;
const WAVE_SHARES = [0.25, 0.33, 0.42] as const;

const PAD_SPOTS = [
    { x: 5.2, y: 10.5 },
    { x: 12.8, y: 11.5 },
    { x: 5.6, y: 16.6 },
    { x: 12.4, y: 16 },
    { x: 9, y: 9 },
    { x: 9, y: 18.6 },
] as const;
const PROP_SPOTS = [
    { x: 14.8, y: 6 },
    { x: 3.4, y: 6 },
    { x: 14.8, y: 20.5 },
    { x: 9, y: 4.5 },
    { x: 9, y: 22.5 },
] as const;
const PICKUP_SPOTS = [
    { x: 3, y: 13.5 },
    { x: 15, y: 13.5 },
    { x: 7, y: 6.5 },
    { x: 11.5, y: 22 },
] as const;

/** Fills a room from its seed: enemies, where they enter, pads and props. */
function encounter(plan: RoomPlan): Spawn[] {
    const random = randomFrom(plan.seed, 'room', plan.room);
    const spawns: Spawn[] = [];
    const open = enemyKinds.filter((kind) => ENEMIES[kind].from <= plan.room);

    WAVES.forEach((state, wave) => {
        const gap = 10 - plan.room;
        let left = BUDGETS[plan.room - 1] * WAVE_SHARES[wave];
        // Each wave leans towards one enemy, so waves feel different.
        const favorite = random.pick(open);
        // Most of a wave comes from one side, which leaves somewhere to go.
        const side = random.next() * Math.PI * 2;
        let tick = wave === 0 ? 12 : 18;
        while (true) {
            const affordable = open.filter(
                (kind) => ENEMIES[kind].cost <= left,
            );
            if (affordable.length === 0) break;
            const kind =
                affordable.includes(favorite) && random.next() < 0.5
                    ? favorite
                    : random.pick(affordable);
            left -= ENEMIES[kind].cost;
            const angle = side + (random.next() - 0.5) * 2.6;
            spawns.push({
                kind,
                state,
                tick,
                at: {
                    x: clamp(9 + Math.cos(angle) * 14, 1.2, ARENA.width - 1.2),
                    y: clamp(
                        13 + Math.sin(angle) * 14,
                        1.2,
                        ARENA.height - 1.2,
                    ),
                },
            });
            tick += gap + Math.floor(random.next() * gap);
        }
    });
    if (plan.room === ROOMS)
        spawns.push({
            kind: 'king',
            state: 'wave3',
            tick: 6,
            at: { x: 9, y: 2.6 },
        });

    const place = (kind: string, spots: readonly Spawn['at'][]) => {
        for (const at of spots) spawns.push({ kind, tick: 0, at });
    };
    place('pad', random.some(PAD_SPOTS, plan.room < 3 ? 2 : 3));
    const [brazier, ...barrels] = random.some(
        PROP_SPOTS,
        2 + Math.floor(random.next() * 3),
    );
    place('brazier', [brazier]);
    place('barrel', barrels);
    random.some(PICKUP_SPOTS, 2).forEach((at, i) => {
        spawns.push({
            kind: random.pick(PICKUPS),
            state: WAVES[i + 1],
            tick: 24,
            at,
        });
    });
    return spawns;
}

const clamp = (value: number, low: number, high: number) =>
    Math.max(low, Math.min(high, value));

// --------------------------------------------------------------------- rules

/** Gold for each defeat. Nothing for a slime, whose halves pay instead. */
const REWARDS: Readonly<Record<string, number>> = {
    slimelet: 1,
    moth: 1,
    beetle: 3,
    king: 20,
};
export const PRICES = { build: 8, upgrade: 15 } as const;
/** What each kind sells for: about half of what it cost. */
const REFUNDS = { totem: 4, tower: 11 } as const;

function keepKinds(chosen: readonly Upgrade[]): EntityKind[] {
    const sturdy = chosen.includes('masonry') ? 3 : 1;
    // They shoot the player's own bolts, so every shot upgrade works on them.
    const totem = (
        id: string,
        health: number,
        cooldown: number,
        range: number,
    ) =>
        ({
            id,
            radius: 0.9,
            health: health * sturdy,
            tags: ['friend', 'built'],
            emitter: {
                kind: 'bolt',
                cooldown,
                aim: { target: 'enemy', range, speed: 0.9 },
            },
            drops: [{ on: 'defeat', kind: 'pad' }],
        }) satisfies EntityKind;
    return [
        { id: 'pad', radius: 0.9 },
        totem('totem', 4, 16, 6.5),
        totem('tower', 7, 9, 7.5),
        // Its shell doesn't burn, but oil sticks to it like to anything else.
        {
            id: 'king',
            radius: 2.1,
            health: 90,
            tags: ['enemy', 'creature'],
            movement: [
                { type: 'seek', target: 'friend', range: 40, speed: 0.07 },
            ],
            emitter: {
                kind: 'spit',
                cooldown: 26,
                aim: { target: 'friend', range: 12, speed: 0.35 },
            },
            carries: [{ kind: 'coal', count: 3, return: 60 }],
        },
        {
            id: 'coal',
            radius: 0.6,
            health: 3,
            tags: ['hot', 'enemy'],
            movement: [{ type: 'orbit', distance: 3.4, period: 60 }],
        },
    ];
}

function boosted(kind: EntityKind, chosen: readonly Upgrade[]): EntityKind {
    const reward = REWARDS[kind.id];
    if (reward !== undefined)
        return {
            ...kind,
            drops: [
                ...(kind.drops ?? []),
                { on: 'defeat', counter: 'gold', amount: reward },
            ],
        };
    if (kind.id !== 'hero') return kind;
    return {
        ...kind,
        health: fullHealth(chosen),
        movement: [
            { type: 'pointer', speed: chosen.includes('swift') ? 0.6 : 0.45 },
        ],
        emitter: kind.emitter && {
            ...kind.emitter,
            cooldown: chosen.includes('quick') ? 5 : 7,
        },
    };
}

/** The spec for one room of a run. The same plan always gives the same room. */
export function keepRoom(plan: RoomPlan): GameSpec {
    const { upgrades: chosen } = plan;
    const base = room(chosen.filter(isPower), false);
    const heavy: ContactEffect = { type: 'damage', side: 'second', amount: 1 };
    const cleared = {
        type: 'count',
        of: 'enemy',
        comparison: 'at-most',
        value: 0,
    } as const;
    return {
        ...base,
        counters: { ...base.counters, gold: plan.gold },
        states: [...WAVES, 'cleared'],
        kinds: [...base.kinds, ...keepKinds(chosen)].map((kind) =>
            boosted(kind, chosen),
        ),
        spawns: [
            ...base.spawns.filter(({ kind }) => kind === 'pool'),
            {
                kind: 'hero',
                tick: 0,
                at: { x: 9, y: 13.5 },
                health: Math.min(plan.health, fullHealth(chosen)),
            },
            ...encounter(plan),
        ],
        commands: [
            {
                id: 'build',
                target: 'pad',
                cost: { counter: 'gold', amount: PRICES.build },
                effects: [{ type: 'become', side: 'first', kind: 'totem' }],
            },
            {
                id: 'upgrade',
                target: 'totem',
                cost: { counter: 'gold', amount: PRICES.upgrade },
                effects: [{ type: 'become', side: 'first', kind: 'tower' }],
            },
            ...(['totem', 'tower'] as const).map((kind) => ({
                id: `sell-${kind}`,
                target: kind,
                effects: [
                    { type: 'become', side: 'first', kind: 'pad' } as const,
                    {
                        type: 'add',
                        counter: 'gold',
                        amount: REFUNDS[kind],
                    } as const,
                ],
            })),
        ],
        contacts: chosen.includes('heavy')
            ? base.contacts.map((rule) =>
                  rule.first === 'bolt' && rule.second === 'enemy'
                      ? { ...rule, effects: [...rule.effects, heavy] }
                      : rule,
              )
            : base.contacts,
        proximity: [
            ...(base.proximity ?? []),
            {
                first: 'king',
                second: 'friend',
                range: 3,
                enter: [{ type: 'damage', side: 'second', amount: 2 }],
            },
            {
                first: 'coal',
                second: 'friend',
                range: 1.4,
                enter: [{ type: 'damage', side: 'second', amount: 1 }],
            },
        ],
        transitions: [...WAVES].map((from, i) => ({
            from,
            to: WAVES[i + 1] ?? 'cleared',
            when: cleared,
        })),
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'fallen',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            { result: 'won', when: { type: 'state', state: 'cleared' } },
        ],
    };
}

/** What selling this kind is called, for a page or a bot that has an entity. */
export const orderFor = (kind: string, action: 'build' | 'upgrade' | 'sell') =>
    action === 'sell' ? `sell-${kind}` : action;
export const refundFor = (kind: string) =>
    kind === 'totem' || kind === 'tower' ? REFUNDS[kind] : undefined;
