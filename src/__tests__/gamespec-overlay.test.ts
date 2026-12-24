/** @jest-environment jsdom */
import { act, createElement } from 'react';
import { mountOverlay, useGame, useGameValue } from '../gamespec/overlay';
import { type Game, play } from '../gamespec/play';
import type { GameSpec } from '../gamespec/spec';

/** Gains a coin every second tick, and is won at tick 6. */
const spec: GameSpec = {
    version: 1,
    arena: { width: 10, height: 10 },
    counters: { coins: 0 },
    kinds: [{ id: 'hero', radius: 1 }],
    spawns: [{ kind: 'hero', tick: 0, at: { x: 5, y: 5 } }],
    contacts: [],
    timers: [
        {
            at: 2,
            every: 2,
            effects: [{ type: 'add', counter: 'coins', amount: 1 }],
        },
    ],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 6 } }],
};

let now = 0;
let next: ((time: number) => void) | undefined;
/** Moves the clock and lets the game and then React do their work. */
const frame = (ms: number) =>
    act(async () => {
        now += ms;
        const callback = next;
        next = undefined;
        callback?.(now);
    });

let game: Game;
let stage: HTMLElement;
let best = 0;
beforeEach(() => {
    now = 0;
    next = undefined;
    best = 0;
    Object.assign(globalThis, {
        IS_REACT_ACT_ENVIRONMENT: true,
        requestAnimationFrame(callback: (time: number) => void) {
            next = callback;
            return 1;
        },
        ResizeObserver: class {
            observe() {}
        },
    });
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    document.body.innerHTML = '<div><canvas></canvas></div>';
    stage = document.querySelector('div') as HTMLElement;
    game = play(spec, {
        canvas: document.querySelector('canvas') as HTMLCanvasElement,
        ticksPerSecond: 10,
        draw() {},
        ticked(_, after) {
            best = Math.max(best, after.counters.coins * 10);
        },
    });
});
afterEach(() => jest.restoreAllMocks());

async function mount(component: () => ReturnType<typeof createElement>) {
    let remove = () => {};
    await act(async () => {
        remove = mountOverlay(game, stage, createElement(component));
    });
    const layer = stage.lastElementChild as HTMLElement;
    const text = () => layer.querySelector('p')?.textContent;
    return { layer, text, remove: () => act(async () => remove()) };
}

test('a component renders again only when what it reads changes', async () => {
    let renders = 0;
    const { text } = await mount(() => {
        renders++;
        // A new object and list each time, as a snapshot would give.
        const { bag } = useGameValue((game) => ({
            bag: [{ coins: game.snapshot().counters.coins }],
        }));
        return createElement('p', null, bag[0].coins);
    });
    expect([text(), renders]).toEqual(['0', 1]);
    await act(async () => game.start());
    await frame(100);
    expect([game.snapshot().tick, text(), renders]).toEqual([1, '0', 1]);
    await frame(100);
    expect([game.snapshot().tick, text(), renders]).toEqual([2, '1', 2]);
    await frame(100);
    expect([game.snapshot().tick, text(), renders]).toEqual([3, '1', 2]);
});

test('several ticks in one frame render once', async () => {
    let renders = 0;
    const { text } = await mount(() => {
        renders++;
        const tick = useGameValue((game) => game.snapshot().tick);
        return createElement('p', null, tick);
    });
    await act(async () => game.start());
    await frame(200);
    expect([text(), renders]).toEqual(['2', 2]);
});

test('it follows the phase and what the page keeps for itself', async () => {
    const { text } = await mount(() => {
        const shown = useGameValue((game) => `${game.phase()} ${best}`);
        return createElement('p', null, shown);
    });
    expect(text()).toBe('ready 0');
    await act(async () => game.start());
    expect(text()).toBe('playing 0');
    for (let i = 0; i < 6; i++) await frame(100);
    expect(text()).toBe('over 30');
});

test('a button in it can act on the game', async () => {
    const { layer } = await mount(() => {
        const { togglePause } = useGame();
        return createElement('input', { type: 'button', onClick: togglePause });
    });
    await act(async () => game.start());
    await act(async () => layer.querySelector('input')?.click());
    expect(game.phase()).toBe('paused');
});

test('a button works while another finger is down, and only once', async () => {
    let presses = 0;
    // The linter wants a literal type that this version can't see here.
    const tag = 'button';
    const { layer } = await mount(() =>
        createElement(tag, { type: 'button', onClick: () => presses++ }),
    );
    const button = layer.querySelector('button') as HTMLElement;
    const canvas = stage.querySelector('canvas') as HTMLElement;
    canvas.setPointerCapture = () => {};
    button.getBoundingClientRect = () =>
        ({ left: 0, top: 0, right: 40, bottom: 40 }) as DOMRect;
    /** Finger 1 is always the first to land. */
    const touch = (
        type: string,
        on: HTMLElement,
        pointerId: number,
        clientX = 20,
    ) =>
        act(async () => {
            const event = new MouseEvent(type, {
                bubbles: true,
                clientX,
                clientY: 20,
            });
            Object.assign(event, {
                pointerType: 'touch',
                pointerId,
                isPrimary: pointerId === 1,
            });
            on.dispatchEvent(event);
        });
    // Steering first.
    await touch('pointerdown', canvas, 1);
    await touch('pointerdown', button, 2);
    await touch('pointerup', button, 2);
    expect(presses).toBe(1);
    // Sliding off the button.
    await touch('pointerdown', button, 3);
    await touch('pointerup', button, 3, 60);
    expect(presses).toBe(1);
    await touch('pointerup', canvas, 1);
    // The button first.
    await touch('pointerdown', button, 1);
    await touch('pointerdown', canvas, 2);
    await touch('pointerup', button, 1);
    expect(presses).toBe(2);
    await touch('pointerup', canvas, 2);
    await touch('pointerdown', canvas, 1);
    await touch('pointerup', canvas, 1);
    // The other finger beside the game, not on it. It lands last, so that only
    // hearing it there can tell.
    await touch('pointerdown', button, 1);
    await touch('pointerdown', document.body, 2);
    await touch('pointerup', button, 1);
    expect(presses).toBe(3);
    await touch('pointerup', document.body, 2);
    // The browser clicks for a finger on its own.
    await touch('pointerdown', button, 1);
    await touch('pointerup', button, 1);
    expect(presses).toBe(3);
});

test('a second finger presses a button in a nested overlay once', async () => {
    let presses = 0;
    const tag = 'button';
    const outer = await mount(() => createElement('section'));
    const inner = outer.layer.querySelector('section') as HTMLElement;
    await act(async () => {
        const ui = createElement(tag, {
            type: 'button',
            onClick: () => presses++,
        });
        mountOverlay(game, inner, ui);
    });
    const button = inner.querySelector('button') as HTMLElement;
    for (const [type, pointerId] of [
        ['pointerdown', 1],
        ['pointerdown', 2],
        ['pointerup', 2],
    ] as const)
        await act(async () => {
            const event = new MouseEvent(type, { bubbles: true });
            Object.assign(event, {
                pointerType: 'touch',
                pointerId,
                isPrimary: pointerId === 1,
            });
            button.dispatchEvent(event);
        });
    expect(presses).toBe(1);
});

test('only controls and marked elements take touches', async () => {
    const { layer } = await mount(() =>
        createElement(
            'section',
            null,
            createElement('p', null, 'Score'),
            createElement('input', { type: 'button' }),
            createElement('div', { 'data-touch': true }, 'Menu'),
        ),
    );
    const touch = (selector: string) =>
        getComputedStyle(layer.querySelector(selector) as Element)
            .pointerEvents;
    expect(getComputedStyle(layer).pointerEvents).toBe('none');
    expect(touch('input')).toBe('auto');
    expect(touch('div')).toBe('auto');
    expect(touch('p')).not.toBe('auto');
});

test('it goes above the canvas, and removing it stops its updates', async () => {
    let reads = 0;
    const { layer, remove } = await mount(() => {
        useGameValue(() => reads++ && 0);
        return createElement('p');
    });
    expect(layer.previousElementSibling?.tagName).toBe('CANVAS');
    await remove();
    expect(stage.children).toHaveLength(1);
    const before = reads;
    await act(async () => game.start());
    await frame(100);
    expect(reads).toBe(before);
});

test('a hook outside an overlay says what is wrong', async () => {
    const { renderToString } = await import('react-dom/server.node');
    const Lost = () => {
        useGame();
        return null;
    };
    expect(() => renderToString(createElement(Lost))).toThrow(
        'Use this inside mountOverlay',
    );
});
