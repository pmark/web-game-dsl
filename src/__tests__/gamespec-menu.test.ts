/** @jest-environment jsdom */
import { createBest } from '../gamespec/arcade';
import { clock, createMenu } from '../gamespec/menu';

let menu: ReturnType<typeof createMenu>;
const screen = () => document.querySelector('[data-menu]') as HTMLElement;
const buttons = () => Array.from(screen().querySelectorAll('button'));
beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '<button id="start">Start</button>';
    menu = createMenu(document.body);
});
afterEach(() => jest.useRealTimers());

test('it says how it went, a moment after the end', () => {
    menu.show({
        title: 'Level 2 clear!',
        lines: [
            ['Time', '41.5 s'],
            ['Best', '38.2 s'],
        ],
        note: 'Your best yet!',
        ends: true,
    });
    expect(screen().hidden).toBe(true);
    jest.advanceTimersByTime(700);
    expect(screen().hidden).toBe(false);
    const parts = Array.from(screen().querySelectorAll('h2, p, dt, dd'));
    expect(parts.map(({ textContent }) => textContent)).toEqual([
        'Level 2 clear!',
        'Your best yet!',
        'Time',
        '41.5 s',
        'Best',
        '38.2 s',
    ]);
});

test('its first button is ready for the keyboard, and a tap for the game is not for it', () => {
    const press = jest.fn();
    menu.show({
        title: 'You won!',
        actions: [{ label: 'Again', press }],
        ends: true,
    });
    jest.advanceTimersByTime(800);
    expect(document.activeElement).toBe(buttons()[0]);
    buttons()[0].click();
    expect(press).not.toHaveBeenCalled();
    jest.advanceTimersByTime(300);
    buttons()[0].click();
    expect(press).toHaveBeenCalledTimes(1);
    expect(screen().hidden).toBe(true);
});

test('a key that is still held presses nothing', () => {
    menu.show({
        title: 'You won!',
        actions: [{ label: 'Again', press: () => undefined }],
        ends: true,
    });
    jest.advanceTimersByTime(1100);
    const key = (repeat: boolean) =>
        buttons()[0].dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'Enter',
                repeat,
                bubbles: true,
                cancelable: true,
            }),
        );
    expect([key(false), key(true)]).toEqual([true, false]);
});

test('nothing under it can be pressed until it goes', () => {
    const start = document.querySelector('#start');
    menu.show({ title: 'You won!', ends: true });
    jest.advanceTimersByTime(700);
    expect(start?.hasAttribute('inert')).toBe(true);
    expect(screen().hasAttribute('inert')).toBe(false);
    menu.hide();
    expect(start?.hasAttribute('inert')).toBe(false);
});

test('a run that starts at once never sees it', () => {
    menu.show({ title: 'You won!', ends: true });
    menu.hide();
    jest.advanceTimersByTime(5000);
    expect(screen().hidden).toBe(true);
});

test('a menu that ends nothing is there at once, and a setting leaves it open', () => {
    let on = true;
    menu.show({
        title: 'Paused',
        text: 'Slide to move.',
        actions: [
            {
                label: () => `Sound: ${on ? 'on' : 'off'}`,
                press: () => {
                    on = !on;
                },
                stays: true,
            },
        ],
    });
    expect(screen().hidden).toBe(false);
    buttons()[0].click();
    expect([screen().hidden, buttons()[0].textContent]).toEqual([
        false,
        'Sound: off',
    ]);
});

test('times read well', () => {
    expect([0.44, 41.5, 59.96, 65, 754.3].map(clock)).toEqual([
        '0.4 s',
        '41.5 s',
        '1:00.0',
        '1:05.0',
        '12:34.3',
    ]);
});

test('the best time is the lowest', () => {
    const best = createBest('time test', true);
    expect([best.offer(40), best.offer(45), best.offer(38)]).toEqual([
        true,
        false,
        true,
    ]);
    expect(createBest('time test', true).read()).toBe(38);
});

test('a menu with many buttons asks the cabinet for its whole panel', () => {
    const actions = ['Resume', 'Powers', 'Start over', 'Sound'].map(
        (label) => ({ label, press: () => {} }),
    );
    menu.show({ title: 'Paused', actions: actions.slice(1) });
    expect(document.body.hasAttribute('data-crowded')).toBe(false);
    menu.show({ title: 'Paused', actions });
    expect(document.body.hasAttribute('data-crowded')).toBe(true);
    menu.hide();
    expect(document.body.hasAttribute('data-crowded')).toBe(false);
});
