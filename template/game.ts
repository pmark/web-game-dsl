import type { GameDefinition } from 'web-game-dsl';

export const game: GameDefinition = {
    title: 'Fox and Fire',
    instructions: 'Slide your thumb to walk. Touch all five coins.',
    ticksPerSecond: 20,
    colors: {
        hero: '#4f7cc4',
        coin: '#ffc83d',
        slime: '#7ac74f',
        torch: '#f0531d',
        fox: '#f08a3c',
    },
    spec: {
        version: 1,
        arena: { width: 24, height: 24 },
        counters: { coins: 0 },
        kinds: [
            {
                id: 'hero',
                radius: 1,
                movement: [{ type: 'pointer', speed: 0.35 }],
            },
            { id: 'coin', radius: 0.7 },
        ],
        spawns: [
            { kind: 'hero', tick: 0, at: { x: 12, y: 12 } },
            { kind: 'coin', tick: 0, at: { x: 4, y: 5 } },
            { kind: 'coin', tick: 0, at: { x: 20, y: 5 } },
            { kind: 'coin', tick: 0, at: { x: 21, y: 13 } },
            { kind: 'coin', tick: 0, at: { x: 18, y: 21 } },
            { kind: 'coin', tick: 0, at: { x: 4, y: 20 } },
        ],
        contacts: [
            {
                first: 'hero',
                second: 'coin',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'coins', amount: 1 },
                ],
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'coins',
                    comparison: 'at-least',
                    value: 5,
                },
            },
        ],
    },
};
