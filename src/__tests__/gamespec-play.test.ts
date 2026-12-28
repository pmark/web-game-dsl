import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type Frame, type Phase, type Tap, play } from '../gamespec/play';
import type { GameSnapshot } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';

/** Ten ticks a second, so a tick is 100 ms. */
const spec: GameSpec = {
    version: 1,
    arena: { width: 20, height: 40 },
    counters: {},
    kinds: [
        {
            id: 'hero',
            radius: 1,
            movement: [{ type: 'pointer', speed: 1 }],
        },
    ],
    spawns: [{ kind: 'hero', tick: 0, at: { x: 10, y: 20 } }],
    contacts: [],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 8 } }],
};

type Listener = (event: object) => void;

/** A page around the canvas, which hears what lands beside it. */
function beside() {
    const listeners = new Map<string, Listener>();
    return {
        surface: {
            addEventListener: (type: string, listener: Listener) =>
                listeners.set(type, listener),
        } as unknown as HTMLElement,
        heard: (type: string, event: object) => listeners.get(type)?.(event),
    };
}

/** The few parts of a browser that `play` uses, with a clock the test moves. */
function browser() {
    const listeners = new Map<string, Listener[]>();
    const listen = (type: string, listener: Listener) =>
        listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    let now = 0;
    let next: ((time: number) => void) | undefined;
    let resized = () => {};
    const canvas = {
        clientWidth: 100,
        width: 0,
        height: 0,
        style: { touchAction: '' },
        addEventListener: listen,
        setPointerCapture() {},
        getBoundingClientRect: () => ({
            left: 10,
            top: 0,
            width: 100,
            height: 200,
        }),
    };
    const styles: { textContent: string }[] = [];
    const page = {
        hidden: false,
        addEventListener: listen,
        createElement: () => ({ textContent: '' }),
        head: {
            prepend: (style: { textContent: string }) => styles.push(style),
        },
    };
    Object.assign(globalThis, {
        document: page,
        devicePixelRatio: 3,
        addEventListener: listen,
        requestAnimationFrame(callback: (time: number) => void) {
            next = callback;
            return 1;
        },
        ResizeObserver: class {
            constructor(callback: () => void) {
                resized = callback;
            }
            observe() {}
        },
    });
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    return {
        canvas,
        page,
        styles,
        resize: () => resized(),
        /** Moves the clock and draws, if a frame was asked for. */
        frame(ms: number) {
            now += ms;
            const callback = next;
            next = undefined;
            callback?.(now);
            return callback !== undefined;
        },
        send(type: string, event: object = {}) {
            for (const listener of listeners.get(type) ?? [])
                listener({ preventDefault() {}, ...event });
        },
    };
}

function open(more: Partial<Parameters<typeof play>[1]> = {}) {
    const view = browser();
    const frames: Frame[] = [];
    const phases: Phase[] = [];
    const ticks: number[] = [];
    const units: number[] = [];
    const game = play(spec, {
        canvas: view.canvas as unknown as HTMLCanvasElement,
        ticksPerSecond: 10,
        player: 'hero',
        resize: (unit) => units.push(unit),
        draw: (frame) => {
            frames.push(frame);
        },
        ticked: (_, after) => ticks.push(after.tick),
        changed: (phase) => phases.push(phase),
        ...more,
    });
    view.resize();
    const x = () => game.snapshot().entities[0].at.x;
    return { ...view, game, frames, phases, ticks, units, x };
}
const last = <T>(items: readonly T[]) => items[items.length - 1];

afterEach(() => jest.restoreAllMocks());

test('it fits the canvas at up to twice its size, and only when that changes', () => {
    const { canvas, resize, units, frames } = open();
    expect([canvas.width, canvas.height]).toEqual([200, 400]);
    resize();
    expect(units).toEqual([10]);
    canvas.clientWidth = 50;
    resize();
    expect(units).toEqual([10, 5]);
    expect(last(frames).unit).toBe(5);
});

test('ticks are fixed, and each frame shows the way between two of them', () => {
    const { game, frame, send, frames, ticks } = open();
    game.start();
    // The canvas starts 10 pixels in, so this is the right edge.
    send('pointermove', { clientX: 110, clientY: 100, pointerType: 'mouse' });
    frame(0);
    frame(100);
    expect(ticks).toEqual([1]);
    frame(50);
    expect(ticks).toEqual([1]);
    expect(last(frames).tick).toBeCloseTo(0.5);
    expect(last(frames).entities[0].at.x).toBeCloseTo(10.5);
    frame(160);
    expect(ticks).toEqual([1, 2, 3]);
});

test('a long gap catches up a little instead of racing ahead', () => {
    const { game, frame, ticks } = open();
    game.start();
    frame(60_000);
    expect(ticks).toEqual([1, 2]);
});

test('pausing stops the ticks, and one step at a time runs one', () => {
    const { game, frame, frames, phases, ticks, send, page } = open();
    game.start();
    frame(100);
    send('keydown', { key: 'p' });
    frame(100);
    expect(frame(100)).toBe(false);
    expect(ticks).toEqual([1]);
    game.stepOnce();
    frame(0);
    expect(ticks).toEqual([1, 2]);
    expect(last(frames).tick).toBe(2);
    game.togglePause();
    page.hidden = true;
    send('visibilitychange');
    game.togglePause();
    expect(phases).toEqual([
        'playing',
        'paused',
        'playing',
        'paused',
        'playing',
    ]);
    // Stepping is only for a paused run.
    game.stepOnce();
    expect(ticks).toEqual([1, 2]);
});

test('arrow keys steer the player and letting go stops it', () => {
    const { game, frame, send, x } = open();
    game.start();
    send('keydown', { key: 'ArrowLeft' });
    frame(100);
    frame(100);
    expect(x()).toBe(8);
    send('keyup', { key: 'ArrowLeft' });
    frame(100);
    expect(x()).toBe(8);
    send('keydown', { key: 'ArrowRight', ctrlKey: true });
    frame(100);
    expect(x()).toBe(8);
});

test('leaving the window lets go of the arrow keys', () => {
    const { game, frame, send, x } = open();
    game.start();
    send('keydown', { key: 'ArrowLeft' });
    frame(100);
    expect(x()).toBe(9);
    send('blur');
    frame(100);
    frame(100);
    expect(x()).toBe(9);
});

test('a touch steers only while it is down, and a bot replaces the person', () => {
    const touch = { clientX: 110, clientY: 100, pointerType: 'touch' };
    const person = open();
    person.game.start();
    person.send('pointermove', { ...touch, buttons: 0 });
    person.frame(100);
    expect(person.x()).toBe(10);
    person.send('pointerdown', { ...touch, pointerId: 1 });
    person.frame(100);
    expect(person.x()).toBe(11);

    const robot = open({ bot: () => ({ x: 0, y: 20 }) });
    robot.game.start();
    robot.send('pointerdown', { ...touch, pointerId: 1 });
    robot.frame(100);
    expect(robot.x()).toBe(9);
});

test('a large game draws fewer dots for each pixel, but never looks coarse', () => {
    const { canvas, resize } = open();
    const dots = [100, 390, 900].map((width) => {
        canvas.clientWidth = width;
        resize();
        return canvas.width / width;
    });
    expect(dots[0]).toBe(2);
    expect(dots[1]).toBeCloseTo(1.57, 2);
    expect(dots[2]).toBe(1.5);
});

test('a thumb beside the game steers too, but not one on a button', () => {
    const page = globalThis as { Element?: unknown };
    const before = page.Element;
    class Part {
        constructor(readonly control: boolean) {}
        closest = () => (this.control ? this : null);
    }
    page.Element = Part;
    try {
        const { surface, heard } = beside();
        const wide = open({ surface });
        wide.game.start();
        const thumb = { clientX: 110, clientY: 300, pointerId: 1 };
        heard('pointerdown', { ...thumb, target: new Part(true) });
        wide.frame(100);
        expect(wide.x()).toBe(10);
        heard('pointerdown', { ...thumb, target: new Part(false) });
        wide.frame(100);
        expect(wide.x()).toBeGreaterThan(10);
    } finally {
        page.Element = before;
    }
});

test('a stick steers in place of the finger, and letting go stops', () => {
    let way: { x: number; y: number } | undefined;
    const { game, frame, send, x } = open({
        player: undefined,
        stick: () => way,
    });
    game.start();
    send('pointerdown', {
        clientX: 110,
        clientY: 100,
        pointerType: 'touch',
        pointerId: 1,
    });
    frame(100);
    expect(x()).toBe(10);
    way = { x: -0.5, y: 0 };
    frame(100);
    expect(x()).toBe(9.5);
    way = { x: -3, y: 0 };
    frame(100);
    expect(x()).toBe(8.5);
    way = undefined;
    frame(100);
    expect(x()).toBe(8.5);
});

test('a finished run stops drawing, and starting again plays a fresh one', () => {
    const { game, frame, frames, phases, ticks } = open();
    game.start();
    for (let i = 0; i < 8; i++) frame(100);
    expect(last(phases)).toBe('over');
    expect(last(frames).tick).toBe(8);
    expect(frame(100)).toBe(true); // The change of phase asked for one more.
    expect(frame(100)).toBe(false);
    game.start();
    expect(game.snapshot().tick).toBe(0);
    frame(100);
    expect(last(ticks)).toBe(1);
});

test('drawing goes on while the page says something still moves', () => {
    let left = 3;
    const { game, frame } = open({ draw: () => left-- > 0 });
    left = 3;
    game.wake();
    expect([frame(16), frame(16), frame(16), frame(16), frame(16)]).toEqual([
        true,
        true,
        true,
        true,
        false,
    ]);
});

test('loading another spec shows it without starting it', () => {
    const seen: GameSnapshot[] = [];
    const { game, frame, frames, send, units } = open({
        ticked: (_, after) => seen.push(after),
    });
    game.start();
    send('keydown', { key: 'ArrowLeft' });
    frame(100);
    frame(100);
    seen.length = 0;
    game.load({ ...spec, arena: { width: 50, height: 50 } });
    expect(units).toEqual([10, 4]);
    // Changing the size draws at once, and must not show the old run.
    expect(last(frames).entities[0].at.x).toBe(10);
    frame(100);
    expect(seen).toEqual([]);
    expect(last(frames).tick).toBe(0);
    game.start();
    frame(100);
    expect(seen).toHaveLength(1);
});

describe('a backdrop', () => {
    const layer = () => ({
        load: jest.fn(),
        ticked: jest.fn(),
        draw: jest.fn(() => false),
        hide: jest.fn(),
    });

    it('is loaded when it is ready, then ticks and draws with the game', async () => {
        const backdrop = layer();
        const { game, frame, canvas } = open({
            backdrop: Promise.resolve(backdrop),
        });
        expect(backdrop.load).not.toHaveBeenCalled();
        await Promise.resolve();
        await Promise.resolve();
        expect(backdrop.load).toHaveBeenCalledWith(
            spec,
            canvas,
            expect.any(Function),
        );
        // It hears where the run is, in case it arrived late.
        expect(backdrop.ticked).toHaveBeenCalledTimes(1);
        game.start();
        frame(0);
        frame(100);
        expect(backdrop.ticked).toHaveBeenCalledTimes(2);
        expect(backdrop.draw).toHaveBeenLastCalledWith(
            expect.objectContaining({ seconds: 0.1 }),
            true,
        );
        const next = { ...spec, arena: { width: 30, height: 40 } };
        game.load(next);
        expect(backdrop.load).toHaveBeenLastCalledWith(
            next,
            canvas,
            expect.any(Function),
        );
    });

    it('keeps drawing while its camera is still moving', async () => {
        const backdrop = layer();
        backdrop.draw.mockReturnValue(true);
        const { frame } = open({ backdrop, draw: () => false });
        await Promise.resolve();
        await Promise.resolve();
        frame(16);
        expect(frame(16)).toBe(true);
        backdrop.draw.mockReturnValue(false);
        frame(16);
        expect(frame(16)).toBe(false);
    });

    it('is not needed: the game plays when it fails to load', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const { game, frame, frames } = open({
            backdrop: Promise.reject(new Error('offline')),
        });
        await new Promise((done) => setImmediate(done));
        expect(warn).toHaveBeenCalled();
        game.start();
        frame(0);
        frame(100);
        expect(frames.length).toBeGreaterThan(1);
        warn.mockRestore();
    });

    it('is dropped when it breaks later, and the game goes on', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        for (const part of ['load', 'ticked', 'draw'] as const) {
            const backdrop = layer();
            const { game, frame, ticks } = open({ backdrop });
            await new Promise((done) => setImmediate(done));
            game.start();
            frame(0);
            backdrop[part].mockImplementation(() => {
                throw new Error('broken');
            });
            game.start({ ...spec });
            for (let i = 0; i < 4; i++) frame(100);
            expect(backdrop.hide).toHaveBeenCalledTimes(1);
            expect(ticks.length).toBeGreaterThan(2);
        }
        warn.mockRestore();
    });
});

test('a listener may subscribe again while it is being told', () => {
    const { game } = open();
    let calls = 0;
    let stop = () => {};
    const listener = () => {
        if (++calls > 5) throw new Error('It never ends');
        stop();
        stop = game.subscribe(listener);
    };
    stop = game.subscribe(listener);
    game.start();
    expect([calls, game.phase()]).toEqual([1, 'playing']);
    stop();
    game.togglePause();
    expect(calls).toBe(1);
});

test('touches belong to the game, not to the browser', () => {
    const { send, styles, canvas } = open();
    expect(styles).toHaveLength(1);
    for (const rule of [
        '-webkit-user-select: none',
        '-webkit-touch-callout: none',
        '-webkit-tap-highlight-color: transparent',
        'touch-action: pan-x pan-y',
        'overscroll-behavior: none',
    ])
        expect(styles[0].textContent).toContain(rule);
    expect(canvas.style.touchAction).toBe('none');
    for (const type of ['touchstart', 'contextmenu', 'gesturestart']) {
        const preventDefault = jest.fn();
        send(type, { preventDefault });
        expect(preventDefault).toHaveBeenCalled();
    }
});

/** Every page with code of its own. The other games use the scaffold's. */
function gamePages() {
    const pages = [
        'scaffold/main.ts',
        ...readdirSync('demos')
            .map((name) => `demos/${name}/main`)
            .flatMap((main) => [`${main}.ts`, `${main}.tsx`])
            .filter((file) => existsSync(file)),
    ];
    expect(pages.length).toBeGreaterThan(5);
    return pages;
}

test('every game page has touches like that', () => {
    const without = gamePages().filter(
        (file) => !/\b(play|touchLikeApp)\(/.test(readFileSync(file, 'utf8')),
    );
    expect(without).toEqual([]);
});

test('every game fills the screen and can be started over without losing first', () => {
    // Undertow has nothing to win or lose. Its X button takes everything away.
    const toys = ['demos/undertow/main.ts'];
    const without = gamePages().filter((file) => {
        if (toys.includes(file)) return false;
        // A HUD made with React has it in the menu that Pause opens.
        const hud = join(dirname(file), 'hud.tsx');
        return existsSync(hud)
            ? !readFileSync(hud, 'utf8').includes("name='Start over'")
            : !readFileSync(file, 'utf8').includes('createScreen(');
    });
    expect(without).toEqual([]);
});

describe('flick', () => {
    const table: GameSpec = {
        ...spec,
        kinds: [{ id: 'ball', radius: 1, edge: 'bounce', friction: 0.5 }],
        spawns: [
            { kind: 'ball', tick: 0, at: { x: 5, y: 20 } },
            { kind: 'ball', tick: 0, at: { x: 15, y: 20 } },
        ],
        commands: [
            {
                id: 'shoot',
                target: 'ball',
                effects: [{ type: 'launch', side: 'first', speed: 2 }],
            },
        ],
        outcomes: [],
    };
    const flick = { command: 'shoot', reach: 4 };
    /** Five pixels to a unit, and the canvas starts 10 pixels in. */
    const finger = (x: number, y: number, pointerId = 1) => ({
        clientX: 10 + x * 5,
        clientY: y * 5,
        pointerId,
        buttons: 1,
    });
    function openTable() {
        const view = open({ flick, player: undefined });
        view.game.load(table);
        view.game.start();
        view.frame(0);
        const places = () =>
            view.game.snapshot().entities.map(({ at }) => [at.x, at.y]);
        return { ...view, places };
    }

    test('pulling back and letting go sends off the nearest one', () => {
        const { send, frame, frames, places } = openTable();
        send('pointerdown', finger(14, 30));
        send('pointermove', finger(14, 32));
        frame(10);
        expect(last(frames).flick).toEqual({
            target: 2,
            aim: { x: 0, y: -0.5 },
        });
        send('pointermove', finger(14, 50));
        frame(10);
        expect(last(frames).flick?.aim).toEqual({ x: 0, y: -1 });
        send('pointerup', finger(16, 30));
        frame(100);
        expect(last(frames).flick).toBeUndefined();
        frame(100);
        // Half strength, to the left.
        expect(places()).toEqual([
            [5, 20],
            [14, 20],
        ]);
    });

    test('a tap, a cancelled pull and a second finger do nothing', () => {
        const { send, frame, frames, places } = openTable();
        const before = places();
        send('pointerdown', finger(5, 20));
        send('pointerup', finger(5.2, 20));
        send('pointerdown', finger(5, 20));
        send('pointerdown', finger(5, 10, 2));
        send('pointermove', finger(5, 30, 2));
        send('pointerup', finger(5, 30, 2));
        frame(10);
        expect(last(frames).flick).toEqual({ target: 1, aim: { x: 0, y: 0 } });
        send('pointermove', finger(1, 20));
        send('pointercancel', finger(1, 20));
        send('pointerup', finger(1, 20));
        frame(200);
        expect(places()).toEqual(before);
    });

    test('a lost release or the end of the run lets the pull go', () => {
        const { game, send, frame, frames, places } = openTable();
        const before = places();
        send('pointerdown', finger(5, 20));
        send('pointermove', finger(1, 20));
        send('lostpointercapture', finger(1, 20));
        send('pointerdown', { ...finger(5, 20), button: 2 });
        send('pointerup', { ...finger(1, 20), button: 2 });
        send('pointerdown', finger(5, 20));
        send('pointermove', finger(1, 20));
        // The same finger again, though its release never came.
        send('pointerdown', finger(14, 30));
        send('pointerup', finger(14, 30));
        frame(200);
        expect(places()).toEqual(before);

        const soon = { type: 'tick', atLeast: 1 } as const;
        game.load({ ...table, outcomes: [{ result: 'won', when: soon }] });
        game.start();
        send('pointerdown', finger(5, 20));
        send('pointermove', finger(1, 20));
        frame(100);
        expect(game.phase()).toBe('over');
        expect(last(frames).flick).toBeUndefined();
    });
});

describe('a tap that gives an order', () => {
    /** An unseen hand that drops food, and two fish. */
    const pond: GameSpec = {
        ...spec,
        counters: { food: 1 },
        kinds: [
            {
                id: 'hand',
                radius: 0.1,
                movement: [{ type: 'pointer', speed: 100 }],
            },
            { id: 'fish', radius: 1 },
            { id: 'food', radius: 0.5 },
        ],
        spawns: [
            { kind: 'hand', tick: 0, at: { x: 1, y: 1 } },
            { kind: 'fish', tick: 0, at: { x: 5, y: 20 } },
            { kind: 'fish', tick: 0, at: { x: 15, y: 20 } },
        ],
        commands: [
            {
                id: 'feed',
                target: 'hand',
                cost: { counter: 'food', amount: 1 },
                effects: [{ type: 'spawn', side: 'first', kind: 'food' }],
            },
            {
                id: 'net',
                target: 'fish',
                effects: [{ type: 'remove', side: 'first' }],
            },
        ],
    };
    /** Taps in arena units, then runs a tick. */
    function pondWith(tap: Tap | undefined) {
        const orders: string[] = [];
        const view = open({
            tap: () => tap,
            tapped: ({ command }) => orders.push(command),
        });
        view.game.start(pond);
        view.frame(0);
        const press = (x: number, y: number) => {
            const at = { clientX: 10 + x * 5, clientY: y * 5, button: 0 };
            view.send('pointerdown', at);
            view.frame(100);
        };
        const kinds = () =>
            view.game.snapshot().entities.map(({ kind }) => kind);
        return { ...view, orders, press, kinds };
    }

    test('drops something exactly there', () => {
        const { press, game, orders } = pondWith({ command: 'feed' });
        press(7, 30);
        const [food] = game
            .snapshot()
            .entities.filter(({ kind }) => kind === 'food');
        expect(food.at.x).toBeCloseTo(7);
        expect(food.at.y).toBeCloseTo(30);
        // Nothing is left to pay for a second one.
        press(3, 3);
        expect(orders).toEqual(['feed']);
    });

    test('goes to the nearest that can take it, within reach', () => {
        const { press, game, kinds, orders } = pondWith({
            command: 'net',
            reach: 2,
        });
        press(10, 20);
        expect(kinds()).toEqual(['hand', 'fish', 'fish']);
        press(13, 20);
        expect(kinds()).toEqual(['hand', 'fish']);
        expect(game.snapshot().entities[1].at.x).toBe(5);
        expect(orders).toEqual(['net']);
    });

    test('gives two quick taps a tick each, both in their own place', () => {
        const { send, frame, game } = pondWith({ command: 'feed' });
        const plenty = { ...pond, counters: { food: 5 } };
        game.start(plenty);
        frame(0);
        const tap = (x: number, y: number) =>
            send('pointerdown', { clientX: 10 + x * 5, clientY: y * 5 });
        tap(4, 10);
        tap(16, 30);
        frame(200);
        const food = game
            .snapshot()
            .entities.filter(({ kind }) => kind === 'food');
        expect(food.map(({ at }) => at.x)).toEqual([4, 16]);
    });

    test('the space bar taps once when the tap leaves the player alone', () => {
        const space = (tap: Tap) => {
            const { send, frame, orders } = pondWith(tap);
            const key = { key: ' ', preventDefault() {} };
            send('keydown', { ...key, repeat: false });
            send('keydown', { ...key, repeat: true });
            send('keyup', key);
            frame(100);
            return orders;
        };
        expect(space({ command: 'feed', holds: true })).toEqual(['feed']);
        expect(space({ command: 'feed' })).toEqual([]);
    });

    test('can leave the player where another finger holds it', () => {
        const { send, frame, x, orders } = pondWith({
            command: 'net',
            reach: 1,
            holds: true,
        });
        const at = (id: number, px: number) => ({
            pointerId: id,
            pointerType: 'touch',
            buttons: 1,
            clientX: 10 + px * 5,
            clientY: 100,
        });
        send('pointerdown', at(1, 10));
        frame(100);
        expect(x()).toBeCloseTo(10);
        send('pointerdown', at(2, 15));
        send('pointermove', at(2, 16));
        frame(100);
        expect(orders).toEqual(['net']);
        expect(x()).toBeCloseTo(10);
        send('pointerup', at(2, 16));
        send('pointermove', at(1, 8));
        frame(100);
        expect(x()).toBeCloseTo(8);
    });

    test('only steers when no tool is chosen', () => {
        const { press, orders, x } = pondWith(undefined);
        press(5, 20);
        expect(orders).toEqual([]);
        expect(x()).toBeCloseTo(5);
    });
});
