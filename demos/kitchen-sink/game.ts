/**
 * Kitchen Sink: a sponge cleans a greasy sink. One arena that uses every
 * GameSpec behavior, so it doubles as the engine's sample and its test game.
 * `kitchen-sink.test.ts` fails if a GameSpec option is missing here.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type { GameSpec } from '../../src/gamespec/spec.js';

export const TICKS_PER_SECOND = 12;

export const kitchenSink = {
    version: 1,
    // Decides every `chance` and random `place` below.
    seed: 1,
    arena: { width: 18, height: 26 },
    counters: {
        spots: 15,
        score: 0,
        streak: 0,
        pulled: 0,
        rinsed: 0,
        fallen: 0,
        seconds: 0,
        rush: 0,
    },
    states: ['scrub', 'pull', 'clog', 'rinse', 'worn'],
    // A backstop: normal play stays well below both.
    limits: { entities: 100, chain: 48 },
    // Where loose droplets trickle: around the sodas, then to the plughole.
    paths: [
        {
            id: 'trickle',
            points: [
                { x: 9, y: 11 },
                { x: 9, y: 14.5 },
            ],
        },
    ],
    statuses: [
        // Soda foam eats grease, and foaming grease passes it on.
        {
            id: 'fizzy',
            duration: 30,
            tags: ['foaming'],
            damage: { amount: 1, every: 24 },
            drops: [{ on: 'defeat', kind: 'sparkle' }],
        },
        // Grease and spit slow the sponge until it wears off or meets soap.
        { id: 'greased', duration: 12, speed: 0.8 },
        { id: 'fresh', duration: 24, clears: ['greased'] },
        // A cork that hit grease slides much farther.
        { id: 'oily', duration: 24, friction: 0.3 },
        // From a tablet: a swollen sponge, a second shooter and a ring of suds,
        // for five seconds.
        {
            id: 'sudsy',
            duration: 60,
            size: 1.25,
            emitter: {
                kind: 'bubble',
                cooldown: 16,
                aim: {
                    target: 'greasy',
                    range: 8,
                    speed: 0.9,
                    select: 'weakest',
                },
            },
            carries: [{ kind: 'suds', count: 3 }],
        },
        // Suds scare off whatever they touch, even though it was chasing you.
        {
            id: 'scared',
            duration: 18,
            reverses: true,
            movement: [
                { type: 'flee', target: 'sponge', range: 40, speed: 0.2 },
            ],
        },
    ],
    kinds: [
        {
            id: 'sponge',
            radius: 0.9,
            health: 8,
            movement: [{ type: 'pointer', speed: 0.55, route: true }],
            emitter: {
                kind: 'bubble',
                cooldown: 7,
                aim: {
                    target: 'grease',
                    range: 8,
                    speed: 0.9,
                    select: 'nearest',
                },
            },
            drops: [
                { on: 'defeat', kind: 'rag' },
                { on: 'defeat', counter: 'fallen', amount: 1 },
            ],
        },
        { id: 'bubble', radius: 0.35, lifetime: 14 },
        {
            id: 'suds',
            radius: 0.7,
            movement: [{ type: 'orbit', distance: 3.8, period: 30 }],
        },

        // Popped grease leaves one droplet, which runs away and grows back if you
        // let it. One for one, so neglected grease never multiplies.
        {
            id: 'grease',
            radius: 0.9,
            health: 2,
            tags: ['greasy'],
            movement: [
                { type: 'seek', target: 'sponge', range: 40, speed: 0.12 },
            ],
            drops: [
                { on: 'defeat', kind: 'droplet', offset: { x: -1, y: 0 } },
                {
                    on: 'defeat',
                    kind: 'sparkle',
                    offset: { x: 1, y: 0 },
                    chance: 0.75,
                },
            ],
        },
        {
            id: 'droplet',
            radius: 0.5,
            lifetime: 108,
            movement: [
                { type: 'flee', target: 'sponge', range: 3.5, speed: 0.3 },
                { type: 'path', path: 'trickle', speed: 0.07 },
                // Far from the sponge, it runs round the cups to cut it off.
                {
                    type: 'prowl',
                    speed: 0.1,
                    cell: 1,
                    walls: 'cup',
                    target: 'sponge',
                    ahead: 2,
                    beyond: 9,
                },
                { type: 'patrol', axis: 'y', speed: 0.1 },
            ],
            drops: [{ on: 'expire', kind: 'grease' }],
        },
        // Bonus points that drift to a nearby sponge.
        {
            id: 'sparkle',
            radius: 0.4,
            lifetime: 96,
            movement: [
                { type: 'seek', target: 'sponge', range: 4, speed: 0.5 },
                // The others drift through the sink in step, faster when few.
                {
                    type: 'march',
                    speed: 0.03,
                    drops: 1,
                    together: 'sparkle',
                    turns: 'marble',
                    hurry: 2,
                },
            ],
        },

        // Both make more grease. Pans can be scrubbed away; the tap cannot.
        { id: 'tap', radius: 0.9, emitter: { kind: 'grease', cooldown: 96 } },
        {
            id: 'pan',
            radius: 1.5,
            health: 6,
            tags: ['greasy'],
            emitter: { kind: 'grease', cooldown: 144 },
            drops: [{ on: 'defeat', kind: 'soap' }],
        },

        // Hazards that hurt grease as much as they hurt you.
        // Now and then a cup's glint leaves a sparkle somewhere in the sink.
        {
            id: 'cup',
            radius: 1,
            emitter: {
                kind: 'sparkle',
                cooldown: 120,
                chance: 0.4,
                place: 'anywhere',
            },
        },
        { id: 'marble', radius: 0.6 },
        // Kick one at the grease. It glides, slows down and stays where it stops.
        { id: 'cork', radius: 0.6, edge: 'bounce', friction: 0.02 },
        {
            id: 'soda',
            radius: 0.7,
            health: 1,
            drops: [{ on: 'defeat', kind: 'splash' }],
        },
        // Touches things on exactly one tick, the one after it appears.
        { id: 'splash', radius: 2.4, lifetime: 2 },

        // Helpers: soap heals, and the duck leaves tablets that launch rockets.
        { id: 'soap', radius: 0.8 },
        {
            id: 'duck',
            radius: 0.9,
            movement: [{ type: 'patrol', axis: 'x', speed: 0.12 }],
            // It lets them go behind it.
            emitter: {
                kind: 'tablet',
                cooldown: 96,
                velocity: { x: -0.05, y: 0 },
                turns: true,
                near: { target: 'sponge', range: 60, within: 170 },
            },
            // It takes its time to turn round at the edge, and first backs up a little.
            turns: { most: 30, backs: { within: 20, ticks: 3 } },
            carries: [{ kind: 'duckling' }, { kind: 'wake' }],
        },
        // Foam behind the duck, which swings round with it.
        {
            id: 'wake',
            radius: 0.4,
            movement: [{ type: 'mount', ahead: -1.5, aside: 0.2 }],
        },
        // Paddles after the duck, but breaks off for a droplet or sparkle near it.
        // It gobbles droplets, and goes first for the one nearest the plughole.
        {
            id: 'duckling',
            radius: 0.5,
            movement: [
                {
                    type: 'seek',
                    target: 'droplet',
                    range: 5,
                    speed: 0.25,
                    around: 'owner',
                    select: 'furthest-along',
                },
                {
                    type: 'seek',
                    target: 'sparkle',
                    range: 4,
                    speed: 0.25,
                    around: 'owner',
                },
                { type: 'follow', distance: 1.7, speed: 0.25, trail: true },
            ],
        },
        // Waits for the duck to come by, then lines up behind the other one.
        { id: 'stray', radius: 0.5 },
        {
            id: 'tablet',
            radius: 0.6,
            box: { width: 1.4, height: 1.2 },
            lifetime: 120,
            drops: [
                { on: 'remove', kind: 'fizz', velocity: { x: -0.5, y: -0.4 } },
                { on: 'remove', kind: 'fizz', velocity: { x: 0, y: -0.65 } },
                { on: 'remove', kind: 'fizz', velocity: { x: 0.5, y: -0.4 } },
            ],
        },
        // Flies up and falls back until something is in range. The clog comes first.
        {
            id: 'fizz',
            radius: 0.4,
            lifetime: 48,
            gravity: { x: 0, y: 0.02 },
            movement: [
                {
                    type: 'seek',
                    target: 'clog',
                    range: 40,
                    speed: 0.6,
                },
                // Then a pan, which is tougher than any grease.
                {
                    type: 'seek',
                    target: 'greasy',
                    range: 4,
                    speed: 0.6,
                    select: 'strongest',
                },
                {
                    type: 'seek',
                    target: 'grease',
                    range: 7,
                    speed: 0.6,
                    select: 'first',
                },
            ],
        },

        // The finale: plug, a warning gurgle, the clog, then the way out.
        {
            id: 'plug',
            radius: 1.1,
            drops: [
                { on: 'remove', kind: 'gurgle' },
                { on: 'remove', kind: 'soap', offset: { x: 0, y: 6 } },
            ],
        },
        {
            id: 'gurgle',
            radius: 1.6,
            lifetime: 30,
            drops: [{ on: 'expire', kind: 'clog' }],
        },
        {
            id: 'clog',
            radius: 1.9,
            health: 30,
            tags: ['greasy'],
            movement: [
                { type: 'seek', target: 'sponge', range: 40, speed: 0.1 },
            ],
            emitter: {
                kind: 'spit',
                cooldown: 34,
                aim: { target: 'sponge', range: 40, speed: 0.34 },
            },
            drops: [
                { on: 'defeat', kind: 'swirl' },
                { on: 'defeat', counter: 'score', amount: 100 },
                { on: 'defeat', counter: 'score', amount: 5, times: 'streak' },
            ],
            carries: [{ kind: 'gunk', count: 2, return: 24 }],
        },
        // Circles the clog, soaks up a bubble, and grows back.
        {
            id: 'gunk',
            radius: 0.6,
            movement: [{ type: 'orbit', distance: 3, period: 48 }],
        },
        { id: 'spit', radius: 0.4, lifetime: 60 },
        { id: 'swirl', radius: 1.4 },
        { id: 'rag', radius: 0.9 },
    ],
    spawns: [
        { kind: 'tap', tick: 0, at: { x: 9, y: 1.6 } },
        { kind: 'pan', tick: 0, at: { x: 3, y: 5.5 } },
        // Someone started on this one.
        { kind: 'pan', tick: 0, at: { x: 15, y: 5.5 }, health: 4 },
        { kind: 'cup', tick: 0, at: { x: 1.2, y: 11 } },
        { kind: 'cup', tick: 0, at: { x: 16.8, y: 11 } },
        {
            kind: 'marble',
            tick: 0,
            at: { x: 5, y: 11 },
            velocity: { x: 0.35, y: 0 },
        },
        { kind: 'cup', tick: 0, at: { x: 15.4, y: 14 } },
        { kind: 'cup', tick: 0, at: { x: 15.4, y: 22 } },
        {
            kind: 'marble',
            tick: 0,
            at: { x: 15.4, y: 18 },
            velocity: { x: 0, y: 0.3 },
        },
        { kind: 'cork', tick: 0, at: { x: 5.5, y: 18 } },
        { kind: 'cork', tick: 0, at: { x: 12.5, y: 18 } },
        { kind: 'soda', tick: 0, at: { x: 6.2, y: 7.4 } },
        { kind: 'soda', tick: 0, at: { x: 11.8, y: 7.4 } },
        { kind: 'soda', tick: 0, at: { x: 9, y: 7 } },
        { kind: 'soda', tick: 0, at: { x: 3, y: 15.5 } },
        { kind: 'plug', tick: 0, at: { x: 9, y: 14.5 } },
        { kind: 'soap', tick: 0, at: { x: 2.6, y: 21 } },
        { kind: 'duck', tick: 0, at: { x: 6, y: 24.6 } },
        { kind: 'stray', tick: 0, at: { x: 13, y: 24.6 } },
        { kind: 'sponge', tick: 0, at: { x: 9, y: 20 } },
        { kind: 'grease', tick: 6, at: { x: 6, y: 13.5 } },
        { kind: 'grease', tick: 48, at: { x: 1.2, y: 14 } },
        // Dinner rush, announced by the one-shot timer.
        { kind: 'grease', tick: 360, at: { x: 1.2, y: 1.2 } },
        { kind: 'grease', tick: 360, at: { x: 6, y: 1.2 } },
        { kind: 'grease', tick: 360, at: { x: 12, y: 1.2 } },
        { kind: 'grease', tick: 360, at: { x: 16.8, y: 1.2 } },
        { kind: 'soda', tick: 360, at: { x: 9, y: 9 } },
        { kind: 'soap', tick: 360, at: { x: 2.6, y: 21 } },
        // Two seconds into the finale, whenever that is.
        { state: 'clog', kind: 'soap', tick: 24, at: { x: 15.4, y: 18 } },
    ],
    commands: [
        // Pressing the button spends points on one more round of fizz.
        {
            id: 'swap',
            target: 'soap',
            state: 'clog',
            cost: { counter: 'score', amount: 100 },
            effects: [{ type: 'become', side: 'first', kind: 'tablet' }],
        },
        // The sponge trades places with a cork, away from the clog.
        {
            id: 'dodge',
            target: 'sponge',
            with: 'cork',
            state: 'clog',
            cost: { counter: 'score', amount: 20 },
            effects: [{ type: 'swap' }],
        },
    ],
    contacts: [
        {
            first: 'duck',
            second: 'stray',
            effects: [
                { type: 'join', side: 'second' },
                { type: 'become', side: 'second', kind: 'duckling' },
            ],
        },
        // Only counts while scrubbing. The rule below still wipes the droplet.
        {
            first: 'sponge',
            second: 'droplet',
            state: 'scrub',
            effects: [{ type: 'add', counter: 'spots', amount: -1 }],
        },
        {
            first: 'duckling',
            second: 'droplet',
            effects: [{ type: 'remove', side: 'second' }],
        },
        {
            first: 'sponge',
            second: 'droplet',
            effects: [
                { type: 'remove', side: 'second' },
                // Each spot is worth more, until something hurts the sponge.
                { type: 'add', counter: 'streak', amount: 1 },
                { type: 'add', counter: 'score', amount: 5, times: 'streak' },
            ],
        },
        {
            first: 'sponge',
            second: 'sparkle',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'score', amount: 5 },
            ],
        },
        {
            first: 'sponge',
            second: 'grease',
            effects: [
                { type: 'damage', side: 'first', amount: 1 },
                { type: 'set', counter: 'streak', to: 0 },
                { type: 'apply', side: 'first', status: 'greased' },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'sponge',
            second: 'spit',
            effects: [
                { type: 'damage', side: 'first', amount: 1 },
                { type: 'set', counter: 'streak', to: 0 },
                { type: 'apply', side: 'first', status: 'greased' },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'sponge',
            second: 'splash',
            effects: [
                { type: 'damage', side: 'first', amount: 1 },
                { type: 'set', counter: 'streak', to: 0 },
            ],
        },
        {
            first: 'sponge',
            second: 'tablet',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'apply', side: 'first', status: 'sudsy' },
                { type: 'add', counter: 'score', amount: 5 },
            ],
        },
        {
            first: 'sponge',
            second: 'plug',
            state: 'pull',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'pulled', amount: 1 },
                { type: 'add', counter: 'score', amount: 50 },
            ],
        },
        {
            first: 'sponge',
            second: 'swirl',
            state: 'rinse',
            effects: [
                // Rinses off the suds that a tablet gave.
                { type: 'clear', side: 'first', status: 'sudsy' },
                { type: 'add', counter: 'rinsed', amount: 1 },
            ],
        },
        {
            first: 'suds',
            second: 'grease',
            effects: [{ type: 'apply', side: 'second', status: 'scared' }],
        },
        {
            first: 'bubble',
            second: 'grease',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
        {
            first: 'bubble',
            second: 'gunk',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'bubble',
            second: 'pan',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
                { type: 'add', counter: 'score', amount: 1 },
                // Some bubbles count for much more.
                { type: 'add', counter: 'score', amount: 9, chance: 0.1 },
            ],
        },
        {
            first: 'bubble',
            second: 'soda',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
        {
            first: 'bubble',
            second: 'clog',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
                { type: 'add', counter: 'score', amount: 1 },
            ],
        },
        {
            first: 'fizz',
            second: 'clog',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 3 },
                { type: 'add', counter: 'score', amount: 3 },
                { type: 'spawn', side: 'second', kind: 'sparkle', speed: 0.3 },
            ],
        },
        {
            first: 'fizz',
            second: 'grease',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 2 },
            ],
        },
        {
            first: 'fizz',
            second: 'pan',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 2 },
                { type: 'add', counter: 'score', amount: 2 },
            ],
        },
        {
            first: 'fizz',
            second: 'soda',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
        // Both rules name the tag, so they cover grease, pans and the clog.
        {
            first: 'splash',
            second: 'greasy',
            effects: [{ type: 'apply', side: 'second', status: 'fizzy' }],
        },
        {
            first: 'foaming',
            second: 'greasy',
            effects: [{ type: 'apply', side: 'second', status: 'fizzy' }],
        },
        {
            first: 'splash',
            second: 'grease',
            effects: [{ type: 'damage', side: 'second', amount: 2 }],
        },
        // A burst also throws the sponge clear. Cups stand in the way of both.
        {
            first: 'splash',
            second: 'sponge',
            effects: [
                { type: 'push', side: 'second', share: 0, distance: 1.8 },
            ],
        },
        {
            first: 'cup',
            second: 'sponge',
            effects: [{ type: 'push', side: 'second' }],
        },
        {
            first: 'cup',
            second: 'grease',
            effects: [{ type: 'push', side: 'second' }],
        },
        {
            first: 'splash',
            second: 'soda',
            effects: [
                { type: 'damage', side: 'second', amount: 1 },
                // The water carries it down the sink a little, wherever it came from.
                {
                    type: 'push',
                    side: 'second',
                    share: 0,
                    distance: 0.2,
                    way: { x: 0, y: 1 },
                },
            ],
        },
        {
            first: 'splash',
            second: 'pan',
            effects: [{ type: 'damage', side: 'second', amount: 3 }],
        },
        {
            first: 'splash',
            second: 'clog',
            effects: [{ type: 'damage', side: 'second', amount: 4 }],
        },
        {
            first: 'marble',
            second: 'grease',
            effects: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        {
            first: 'sponge',
            second: 'cork',
            effects: [{ type: 'launch', side: 'second', speed: 0.8 }],
        },
        // A burst throws a cork, on top of the speed it already has, and spins it off to a side.
        {
            first: 'splash',
            second: 'cork',
            effects: [
                { type: 'launch', side: 'second', speed: 0.5, adds: true },
                {
                    type: 'launch',
                    side: 'second',
                    speed: 0.1,
                    adds: true,
                    around: true,
                },
                // The sink slopes, so the water carries it down.
                {
                    type: 'launch',
                    side: 'second',
                    speed: 0.1,
                    adds: true,
                    way: { x: 0, y: 1 },
                },
            ],
        },
        // Grease that walks into a cork lying still isn't hurt.
        {
            first: 'cork',
            second: 'grease',
            speed: { above: 0.2 },
            effects: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        // Whoever is on a streak hits harder.
        {
            first: 'cork',
            second: 'grease',
            speed: { above: 0.2 },
            when: {
                type: 'counter',
                counter: 'streak',
                comparison: 'at-least',
                value: 3,
            },
            effects: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        {
            first: 'cork',
            second: 'grease',
            effects: [
                { type: 'bounce', side: 'first', keep: 0.6 },
                { type: 'apply', side: 'first', status: 'oily' },
            ],
        },
        {
            first: 'cork',
            second: 'cork',
            effects: [
                { type: 'bounce', side: 'first', share: 0.5 },
                { type: 'bounce', side: 'second', share: 0.5 },
            ],
        },
        // Off a cup at an angle, unlike a marble, which stays in its lane.
        {
            first: 'cork',
            second: 'cup',
            effects: [{ type: 'bounce', side: 'first', keep: 0.8 }],
        },
        {
            first: 'marble',
            second: 'cup',
            effects: [
                { type: 'bounce', side: 'first', axis: 'x' },
                { type: 'bounce', side: 'first', axis: 'y' },
            ],
        },
        {
            first: 'marble',
            second: 'sponge',
            effects: [
                { type: 'bounce', side: 'first', axis: 'x' },
                { type: 'bounce', side: 'first', axis: 'y' },
            ],
        },
    ],
    proximity: [
        // Entering range fires once, so an overlap can't drain health every tick.
        {
            first: 'marble',
            second: 'sponge',
            range: 1.5,
            enter: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        {
            first: 'clog',
            second: 'sponge',
            range: 2.8,
            enter: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        // Soap heals on arrival and is used up when you leave.
        {
            first: 'sponge',
            second: 'soap',
            range: 2,
            enter: [
                { type: 'heal', side: 'first', amount: 3 },
                { type: 'apply', side: 'first', status: 'fresh' },
            ],
            leave: [{ type: 'remove', side: 'second' }],
        },
    ],
    timers: [
        {
            at: 12,
            every: 12,
            effects: [{ type: 'add', counter: 'seconds', amount: 1 }],
        },
        { at: 360, effects: [{ type: 'add', counter: 'rush', amount: 1 }] },
        // Once the plug is out, the gurgling drain splashes the sponge clean.
        {
            at: 6,
            state: 'clog',
            target: 'sponge',
            effects: [{ type: 'apply', side: 'first', status: 'fresh' }],
        },
    ],
    transitions: [
        // No `from`: the sponge can wear out in any state.
        {
            to: 'worn',
            when: {
                type: 'counter',
                counter: 'fallen',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            from: 'scrub',
            to: 'pull',
            when: {
                type: 'counter',
                counter: 'spots',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            from: 'pull',
            to: 'clog',
            when: {
                type: 'counter',
                counter: 'pulled',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            from: 'clog',
            to: 'rinse',
            when: {
                type: 'count',
                of: 'swirl',
                comparison: 'at-least',
                value: 1,
            },
        },
    ],
    outcomes: [
        { result: 'lost', when: { type: 'state', state: 'worn' } },
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'rinsed',
                comparison: 'at-least',
                value: 1,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 2160 } },
    ],
} as const satisfies GameSpec;

export type Kind = (typeof kitchenSink.kinds)[number]['id'];
