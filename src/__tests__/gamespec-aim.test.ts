/** @jest-environment jsdom */
import { createStick } from '../gamespec/pilot';
import { createSimulation } from '../gamespec/simulation';
import { type GameSpec, parseGameSpec } from '../gamespec/spec';

const spec: GameSpec = {
    version: 1,
    arena: { width: 40, height: 40 },
    counters: {},
    kinds: [
        { id: 'hero', radius: 1 },
        { id: 'rock', radius: 1 },
        { id: 'shot', radius: 0.2 },
        { id: 'chip', radius: 0.2 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 10, y: 10 } },
        { kind: 'rock', tick: 0, at: { x: 11, y: 10 } },
    ],
    commands: [
        {
            id: 'shoot',
            target: 'hero',
            effects: [{ type: 'spawn', side: 'first', kind: 'shot', speed: 2 }],
        },
    ],
    contacts: [],
    outcomes: [],
};
/** How far each of a kind went from where the hero is, after two ticks. */
function born(sim: ReturnType<typeof createSimulation>, wanted: string) {
    sim.step();
    return sim
        .step()
        .entities.filter(({ kind }) => kind === wanted)
        .map(({ at }) => ({ x: at.x - 10, y: at.y - 10 }));
}

test('a command sends off what it spawns where the order aims', () => {
    const sim = createSimulation(spec);
    const [hero] = sim.snapshot().entities;
    const order = { command: 'shoot', target: hero.id };
    expect(sim.can(order)).toBe(false);
    expect(sim.can({ ...order, aim: { x: 0, y: -1 } })).toBe(true);
    sim.order({ ...order, aim: { x: 0, y: -0.5 } });
    expect(born(sim, 'shot')).toEqual([{ x: 0, y: -1 }]);
});

test('a contact sends it straight away from the other side', () => {
    const chips = (side: 'first' | 'second') => {
        const sim = createSimulation({
            ...spec,
            contacts: [
                {
                    first: 'hero',
                    second: 'rock',
                    effects: [
                        { type: 'spawn', side, kind: 'chip', speed: 3 },
                        { type: 'remove', side: 'second' },
                    ],
                },
            ],
        });
        return born(sim, 'chip');
    };
    expect(chips('first')).toEqual([{ x: -3, y: 0 }]);
    // From the rock, which was one to the right.
    expect(chips('second')).toEqual([{ x: 4, y: 0 }]);
});

test('a timer has nowhere to send it', () => {
    const timed = {
        ...spec,
        timers: [
            { at: 1, target: 'hero', effects: spec.commands?.[0].effects },
        ],
    };
    expect(() => parseGameSpec(timed)).toThrow('speed');
});

describe('two sticks on one screen', () => {
    const touch = (area: HTMLElement, type: string, id: number, x: number) => {
        const event = new MouseEvent(type, { clientX: x, clientY: 0 });
        area.dispatchEvent(Object.assign(event, { pointerId: id }));
    };
    const press = (type: string, key: string) =>
        dispatchEvent(new KeyboardEvent(type, { key }));
    const pair = () => {
        const area = document.createElement('div');
        const moves = createStick(area, { part: 'moves' });
        const aims = createStick(area, { part: 'aims', beside: moves });
        return { area, moves, aims };
    };

    test('the first finger moves and the next aims, until each lifts', () => {
        const { area, moves, aims } = pair();
        touch(area, 'pointerdown', 1, 0);
        touch(area, 'pointermove', 1, -52);
        expect(moves.read()?.x).toBe(-1);
        expect(aims.read()).toBeUndefined();
        touch(area, 'pointerdown', 2, 200);
        touch(area, 'pointermove', 2, 252);
        expect([moves.read()?.x, aims.read()?.x]).toEqual([-1, 1]);
        // The aiming thumb goes on aiming, and a new one moves again.
        touch(area, 'pointerup', 1, -52);
        expect([moves.read(), aims.read()?.x]).toEqual([undefined, 1]);
        touch(area, 'pointerdown', 3, 0);
        touch(area, 'pointermove', 3, 52);
        expect([moves.read()?.x, aims.read()?.x]).toEqual([1, 1]);
    });

    test('WASD moves, and the arrow keys and the mouse then aim', () => {
        const { area, moves, aims } = pair();
        press('keydown', 'd');
        press('keydown', 'ArrowUp');
        expect(moves.read()).toEqual({ x: 1, y: 0 });
        expect(aims.read()).toEqual({ x: 0, y: -1 });
        touch(area, 'pointerdown', 1, 0);
        touch(area, 'pointermove', 1, 52);
        expect(aims.read()?.x).toBe(1);
        for (const key of ['d', 'ArrowUp']) press('keyup', key);
        expect(moves.read()).toBeUndefined();
        touch(area, 'pointerup', 1, 52);
        // Also when the mouse came first.
        touch(area, 'pointerdown', 2, 0);
        press('keydown', 'd');
        expect(moves.read()).toEqual({ x: 1, y: 0 });
        press('keyup', 'd');
    });

    test('a stick of its own still takes every key and the newest finger', () => {
        const area = document.createElement('div');
        const stick = createStick(area);
        press('keydown', 'ArrowLeft');
        expect(stick.read()?.x).toBe(-1);
        touch(area, 'pointerdown', 1, 0);
        touch(area, 'pointerdown', 2, 100);
        touch(area, 'pointermove', 2, 152);
        expect(stick.read()?.x).toBe(1);
        press('keyup', 'ArrowLeft');
    });
});
