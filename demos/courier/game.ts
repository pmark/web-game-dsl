import type { GameSpec } from '../../src/gamespec/spec';

export const game = {
    title: 'Courier Run',
    instructions: 'Hold and drag to the gold parcel, then the green exit. Avoid the red patrol before time runs out.',
    colors: { courier: '#3ca8ff', parcel: '#e8ac26', exit: '#36a76e', patrol: '#ed6475' } as Record<string, string>,
    spec: {
        version: 1,
        arena: { width: 20, height: 12 },
        counters: { parcel: 0, delivered: 0, hit: 0 },
        states: ['pickup', 'deliver', 'done'],
        kinds: [
            { id: 'courier', radius: 0.65, movement: [{ type: 'pointer', speed: 0.8 }] },
            { id: 'parcel', radius: 0.8 },
            { id: 'exit', radius: 1 },
            { id: 'patrol', radius: 0.7, movement: [{ type: 'patrol', axis: 'y', speed: 0.3 }] },
        ],
        spawns: [
            { kind: 'courier', tick: 0, at: { x: 2, y: 6 } },
            { kind: 'parcel', tick: 0, at: { x: 7, y: 3 } },
            { kind: 'exit', tick: 0, at: { x: 18, y: 6 } },
            { kind: 'patrol', tick: 0, at: { x: 12, y: 6 } },
        ],
        contacts: [
            { first: 'courier', second: 'parcel', state: 'pickup', effects: [
                { type: 'remove', side: 'second' }, { type: 'add', counter: 'parcel', amount: 1 },
            ] },
            { first: 'courier', second: 'exit', state: 'deliver', effects: [
                { type: 'add', counter: 'delivered', amount: 1 },
            ] },
            { first: 'courier', second: 'patrol', effects: [
                { type: 'add', counter: 'hit', amount: 1 },
            ] },
        ],
        transitions: [
            { from: 'pickup', to: 'deliver', when: { type: 'counter', counter: 'parcel', comparison: 'at-least', value: 1 } },
            { from: 'deliver', to: 'done', when: { type: 'counter', counter: 'delivered', comparison: 'at-least', value: 1 } },
        ],
        outcomes: [
            { result: 'lost', when: { type: 'counter', counter: 'hit', comparison: 'at-least', value: 1 } },
            { result: 'won', when: { type: 'state', state: 'done' } },
            { result: 'lost', when: { type: 'tick', atLeast: 180 } },
        ],
    } satisfies GameSpec,
};
