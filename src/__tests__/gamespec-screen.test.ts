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
