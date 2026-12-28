/** @jest-environment jsdom */
import { createBest } from '../gamespec/arcade';
import { clock, createEnding } from '../gamespec/ending';

let ending: ReturnType<typeof createEnding>;
const screen = () => document.querySelector('[data-ending]') as HTMLElement;
const buttons = () => Array.from(screen().querySelectorAll('button'));
beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '<button id="start">Start</button>';
    ending = createEnding(document.body);
});
afterEach(() => jest.useRealTimers());

test('it says how it went, a moment after the end', () => {
    ending.show({
        title: 'Level 2 clear!',
        lines: [
            ['Time', '41.5 s'],
            ['Best', '38.2 s'],
        ],
        note: 'Your best yet!',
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
    ending.show({ title: 'You won!', actions: [{ label: 'Again', press }] });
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
    ending.show({
        title: 'You won!',
        actions: [{ label: 'Again', press: () => undefined }],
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
    ending.show({ title: 'You won!' });
    jest.advanceTimersByTime(700);
    expect(start?.hasAttribute('inert')).toBe(true);
    expect(screen().hasAttribute('inert')).toBe(false);
    ending.hide();
    expect(start?.hasAttribute('inert')).toBe(false);
});

test('a run that starts at once never sees it', () => {
    ending.show({ title: 'You won!' });
    ending.hide();
    jest.advanceTimersByTime(5000);
    expect(screen().hidden).toBe(true);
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
