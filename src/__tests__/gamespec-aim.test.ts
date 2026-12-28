/** @jest-environment jsdom */
import { createStick, createSticks } from '../gamespec/pilot';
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
    const touch = (area: Element, type: string, id: number, x: number) => {
        const event = new MouseEvent(type, { clientX: x, bubbles: true });
        area.dispatchEvent(Object.assign(event, { pointerId: id }));
    };
    const press = (type: string, key: string) =>
        dispatchEvent(new KeyboardEvent(type, { key }));
    /** A screen 400 wide. */
    const screen = () => {
        const area = document.createElement('div');
        area.getBoundingClientRect = () => new DOMRect(0, 0, 400, 800);
        return area;
    };
    /** A thumb lands and slides 60 to the right. */
    const slide = (area: Element, id: number, x: number) => {
        touch(area, 'pointerdown', id, x);
        touch(area, 'pointermove', id, x + 60);
    };
    const pair = () => {
        const area = screen();
        const sticks = createSticks(area, 60);
        const now = () => [sticks.moves.read()?.x, sticks.aims.read()?.x];
        return { area, sticks, now };
    };
    beforeAll(() => {
        // The pretend browser has no rectangles.
        globalThis.DOMRect ??= class {
            constructor(
                readonly left: number,
                readonly top: number,
                readonly width: number,
                readonly height: number,
            ) {}
        } as unknown as typeof DOMRect;
    });

    test.each([
        [50, 300],
        [300, 50],
    ])('the first thumb moves on either side, from %i', (first, second) => {
        const { area, now } = pair();
        slide(area, 1, first);
        expect(now()).toEqual([1, undefined]);
        slide(area, 2, second);
        expect(now()).toEqual([1, 1]);
        touch(area, 'pointerup', 1, first);
        expect(now()).toEqual([undefined, 1]);
        slide(area, 3, first);
        expect(now()).toEqual([1, 1]);
    });

    test('once both were down, lifting both never swaps them', () => {
        const { area, sticks, now } = pair();
        slide(area, 1, 50);
        slide(area, 2, 300);
        touch(area, 'pointerup', 1, 50);
        touch(area, 'pointerup', 2, 300);
        // The aiming thumb lands first this time.
        slide(area, 3, 300);
        expect(now()).toEqual([undefined, 1]);
        slide(area, 4, 50);
        expect(now()).toEqual([1, 1]);
        sticks.release();
        expect(now()).toEqual([undefined, undefined]);
        // A new game doesn't know the sides yet.
        sticks.forget();
        slide(area, 5, 300);
        expect(now()).toEqual([1, undefined]);
    });

    test('a thumb that crosses the middle keeps its part', () => {
        const { area, now } = pair();
        slide(area, 1, 50);
        slide(area, 2, 300);
        touch(area, 'pointerup', 1, 50);
        slide(area, 3, 250);
        touch(area, 'pointerup', 2, 300);
        slide(area, 4, 150);
        touch(area, 'pointerup', 3, 250);
        touch(area, 'pointerup', 4, 150);
        slide(area, 5, 50);
        expect(now()).toEqual([1, undefined]);
    });

    test('a mouse pressed before WASD does not hold it back', () => {
        const { area, sticks } = pair();
        touch(area, 'pointerdown', 1, 300);
        press('keydown', 'd');
        expect(sticks.moves.read()).toEqual({ x: 1, y: 0 });
        press('keyup', 'd');
    });

    test('a button on the screen stays a button', () => {
        const { area, now } = pair();
        const button = document.createElement('button');
        area.append(button);
        slide(button, 1, 50);
        expect(now()).toEqual([undefined, undefined]);
    });

    test('WASD moves, and the arrow keys and the mouse then aim', () => {
        const { area, sticks, now } = pair();
        press('keydown', 'd');
        press('keydown', 'ArrowUp');
        expect(sticks.moves.read()).toEqual({ x: 1, y: 0 });
        expect(sticks.aims.read()).toEqual({ x: 0, y: -1 });
        slide(area, 1, 50);
        expect(now()).toEqual([1, 1]);
        for (const key of ['d', 'ArrowUp']) press('keyup', key);
        expect(sticks.moves.read()).toBeUndefined();
    });

    test('a longer slide takes a longer thumb', () => {
        const area = screen();
        const stick = createStick(area, { slide: 120 });
        slide(area, 1, 50);
        expect(stick.read()?.x).toBe(0.5);
    });

    test('a resting thumb points nowhere, and a steady stick is all or nothing', () => {
        const area = screen();
        const gradual = createStick(area, { slide: 100, slack: 0.1 });
        const steady = createStick(area, { slack: 0.25, steady: true });
        touch(area, 'pointerdown', 1, 0);
        expect(gradual.read()).toEqual({ x: 0, y: 0 });
        expect(steady.read()).toEqual({ x: 0, y: 0 });
        touch(area, 'pointermove', 1, 4);
        expect(gradual.read()).toEqual({ x: 0, y: 0 });
        touch(area, 'pointermove', 1, 55);
        expect(gradual.read()?.x).toBeCloseTo(0.5);
        expect(steady.read()).toEqual({ x: 1, y: 0 });
    });

    test('a stick of its own takes every key and the newest finger', () => {
        const area = screen();
        const stick = createStick(area);
        press('keydown', 'ArrowLeft');
        expect(stick.read()?.x).toBe(-1);
        touch(area, 'pointerdown', 1, 0);
        slide(area, 2, 100);
        expect(stick.read()?.x).toBeCloseTo(1);
        press('keyup', 'ArrowLeft');
    });
});
