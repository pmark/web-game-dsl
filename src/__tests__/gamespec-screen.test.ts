/** @jest-environment jsdom */
import type { Phase } from '../gamespec/play';
import { createScreen, fitScreen } from '../gamespec/screen';

describe('fitScreen', () => {
    const taken = { above: 52, under: 0, side: 100 };
    const phones = [
        [320, 568],
        [390, 664],
        [430, 932],
        [568, 320],
        [667, 375],
        [932, 430],
        [820, 1180],
        [1280, 800],
    ];

    test.each([0.5, 2 / 3, 0.9, 1, 1.7])(
        'a game of shape %f fits on every screen, with its score',
        (shape) => {
            for (const [width, height] of phones) {
                const fits = fitScreen({ width, height }, shape, taken);
                const beside = fits.layout === 'beside';
                expect(fits.width).toBeLessThanOrEqual(
                    beside ? width - 200 : width,
                );
                expect(fits.height).toBeLessThanOrEqual(
                    beside ? height : height - 52,
                );
                expect(fits.width / fits.height).toBeCloseTo(shape, 1);
            }
        },
    );

    test('a tall game has its score above it on a phone held upright, and beside it on its side', () => {
        const layout = (width: number, height: number, shape = 2 / 3) =>
            fitScreen({ width, height }, shape, taken).layout;
        expect([layout(390, 664), layout(667, 375)]).toEqual([
            'above',
            'beside',
        ]);
        // A wide one is larger under its score.
        expect(layout(667, 375, 1.7)).toBe('above');
    });

    test('it leaves the room that buttons take', () => {
        const { height } = fitScreen({ width: 390, height: 664 }, 0.6, {
            above: 52,
            under: 90,
            side: 100,
        });
        expect(height).toBeLessThanOrEqual(664 - 142);
    });
});

describe('scenery beside a game', () => {
    /** A page of this size with a game of 18 by 26, and what its scenery was painted with. */
    function open(width: number, height: number) {
        Object.assign(globalThis, {
            ResizeObserver: class {
                observe() {}
            },
        });
        document.body.innerHTML = '<div><canvas></canvas></div>';
        const stage = document.body.firstElementChild as HTMLElement;
        for (const [name, value] of Object.entries({
            clientWidth: width,
            clientHeight: height,
        }))
            Object.defineProperty(document.body, name, {
                value,
                configurable: true,
            });
        const g = new Proxy(
            {},
            { get: () => () => undefined, set: () => true },
        );
        const painted: { unit: number; left: number; right: number }[] = [];
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            g as never,
        );
        const screen = createScreen({
            title: 'Keep',
            stage,
            shape: 18 / 26,
            beside: {
                width: 18,
                height: 26,
                scene: (_, unit, sides) => painted.push({ unit, ...sides }),
            },
            togglePause() {},
            startOver() {},
        });
        const sides = document.querySelector(
            '[data-part=beside]',
        ) as HTMLCanvasElement;
        return { painted, screen, sides, stage };
    }
    afterEach(() => jest.restoreAllMocks());

    test('on a laptop it fills both sides alike, and the game keeps its shape', () => {
        const { painted, screen, sides, stage } = open(1440, 780);
        const [wide, tall] = [stage.style.width, stage.style.height].map(
            Number.parseFloat,
        );
        expect(wide / tall).toBeCloseTo(18 / 26, 1);
        expect(sides.hidden).toBe(false);
        expect(Number.parseFloat(sides.style.width)).toBeGreaterThan(
            wide * 1.8,
        );
        expect(sides.style.height).toBe(stage.style.height);
        expect(painted).toHaveLength(1);
        expect(painted[0].left).toBeLessThan(-5);
        expect(painted[0].right - 18).toBeCloseTo(-painted[0].left);
        // Nothing is painted twice, unless a level looks different.
        screen.fit();
        expect(painted).toHaveLength(1);
        screen.paintBeside();
        expect(painted).toHaveLength(2);
    });

    test('a tall phone has none, as the game fills it', () => {
        const { painted, sides, stage } = open(390, 844);
        expect([sides.hidden, painted.length]).toEqual([true, 0]);
        expect(Number.parseFloat(stage.style.width)).toBeGreaterThan(370);
    });
});

describe('createScreen', () => {
    let phase: Phase;
    let runs: number;
    let screen: ReturnType<typeof createScreen>;
    const pause = () =>
        document.querySelector('[data-part=pause]') as HTMLButtonElement;
    const menu = () => document.querySelector('[data-menu]') as HTMLElement;
    const labels = () =>
        Array.from(menu().querySelectorAll('button')).map(
            ({ textContent }) => textContent,
        );
    const press = (label: string) =>
        Array.from(menu().querySelectorAll('button'))
            .find(({ textContent }) => textContent === label)
            ?.click();
    const go = (to: Phase) => {
        phase = to;
        screen.changed(to);
    };

    beforeEach(() => {
        Object.assign(globalThis, {
            ResizeObserver: class {
                observe() {}
            },
        });
        runs = 0;
        let muted = false;
        document.body.innerHTML =
            '<div><canvas></canvas></div><p><button>Bark</button></p>';
        screen = createScreen({
            title: 'Sheepdog',
            cabinet: { buttons: ['#c8402a', '#ffc91f'] },
            tools: document.querySelector('p') as HTMLElement,
            stage: document.body.firstElementChild as HTMLElement,
            shape: 1,
            keys: 'The arrow keys steer.',
            togglePause: () => go(phase === 'playing' ? 'paused' : 'playing'),
            startOver() {
                runs++;
                go('playing');
            },
            sounds: {
                muted: () => muted,
                mute: (off) => {
                    muted = off;
                },
            },
            paused: () => ({ text: 'Slide to move.' }),
        });
    });

    // An earlier test's page would hear the keys of the next one.
    afterEach(() => go('over'));

    test('the Pause button is there only while playing', () => {
        expect(pause().hidden).toBe(true);
        go('playing');
        expect([pause().hidden, menu().hidden]).toEqual([false, true]);
        pause().click();
        expect([pause().hidden, menu().hidden]).toEqual([true, false]);
        expect(menu().textContent).toContain('Slide to move.');
        press('Resume');
        expect([phase, menu().hidden]).toEqual(['playing', true]);
    });

    test('Escape and P pause and go on, but only while a run is going', () => {
        const hit = (key: string, on: EventTarget = document.body) => {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
            });
            on.dispatchEvent(event);
            return event.defaultPrevented;
        };
        go('ready');
        expect([hit('Escape'), phase]).toEqual([false, 'ready']);
        go('playing');
        for (const key of ['Escape', 'p']) {
            hit(key);
            expect([phase, menu().hidden]).toEqual(['paused', false]);
            hit(key);
            expect([phase, menu().hidden]).toEqual(['playing', true]);
        }
        // From a menu that Pause led to, Escape never goes on with the run.
        hit('Escape');
        screen.show({ title: 'Combos', actions: [] });
        hit('Escape');
        expect(phase).toBe('paused');
        go('playing');
        const field = document.body.appendChild(
            document.createElement('input'),
        );
        hit('p', field);
        expect(phase).toBe('playing');
        go('over');
        expect([hit('Escape'), phase]).toEqual([false, 'over']);
    });

    test('P pauses once on a page where `play` has heard it first', () => {
        go('playing');
        const heard = (event: KeyboardEvent) => {
            event.preventDefault();
            go('paused');
        };
        // On the way down, so before the screen.
        addEventListener('keydown', heard, true);
        document.body.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'p',
                bubbles: true,
                cancelable: true,
            }),
        );
        removeEventListener('keydown', heard, true);
        expect(phase).toBe('paused');
    });

    test('no phone can zoom the page', () => {
        const tags = document.querySelectorAll('meta[name=viewport]');
        expect(tags).toHaveLength(1);
        expect(tags[0].getAttribute('content')).toContain('user-scalable=no');
    });

    test('its menus say what the keys do where there is a mouse', () => {
        const actions = [{ label: 'Play', press: () => undefined }];
        const said = (mouse: boolean, ends = false, title = 'Sheepdog') => {
            Object.assign(globalThis, {
                matchMedia: () => ({ matches: mouse }),
            });
            screen.show({ title, text: 'Herd.', actions, ends });
            return menu().querySelector('p')?.textContent;
        };
        expect(said(true)).toBe('Herd.\n\nThe arrow keys steer.');
        expect(said(true, true)).toBe('Herd.');
        expect(said(true, false, 'Start afresh?')).toBe('Herd.');
        expect(said(false)).toBe('Herd.');
        Reflect.deleteProperty(globalThis, 'matchMedia');
    });

    test('its menu starts over and turns the sound off', () => {
        go('playing');
        pause().click();
        expect(labels()).toEqual(['Resume', 'Start over', 'Sound: on']);
        press('Sound: on');
        expect(labels()).toContain('Sound: off');
        press('Start over');
        expect([runs, phase, menu().hidden]).toEqual([1, 'playing', true]);
    });

    test('a title has the switch for the sound, and an ending only what comes next', () => {
        const actions = [{ label: 'Play', press: () => undefined }];
        screen.show({ title: 'A game', actions });
        expect(labels()).toEqual(['Play', 'Sound: on']);
        screen.show({ title: 'Game over', actions, ends: true });
        expect(labels()).toEqual(['Play']);
    });

    test('the page is a cabinet: its name on the sign, a joystick, and only push buttons', async () => {
        const part = (name: string) =>
            document.querySelectorAll(`[data-part=${name}]`);
        expect(part('marquee')[0].textContent).toBe('Sheepdog');
        expect(part('joystick')).toHaveLength(1);
        const tools = part('tools')[0];
        // One that comes later, such as from React, is dressed too.
        tools.append(document.createElement('button'));
        await Promise.resolve();
        const colors = Array.from(tools.querySelectorAll('button')).map(
            (button) => [
                button.dataset.push,
                button.style.getPropertyValue('--push'),
            ],
        );
        expect(colors).toEqual([
            ['', '#c8402a'],
            ['', '#ffc91f'],
        ]);
        expect(pause().dataset.push).toBe('');
    });
});
