/** @jest-environment jsdom */
import { createStartOver } from '../gamespec/startOver';

let runs = 0;
let again: ReturnType<typeof createStartOver>;
let button: HTMLButtonElement;
beforeEach(() => {
    jest.useFakeTimers();
    runs = 0;
    document.body.innerHTML = '<div></div>';
    const place = document.body.firstElementChild as Element;
    again = createStartOver(place, () => runs++);
    button = place.querySelector('button') as HTMLButtonElement;
});
afterEach(() => jest.useRealTimers());

test('it takes two taps, and one alone is soon forgotten', () => {
    again.show(true);
    button.click();
    expect([runs, button.textContent]).toEqual([0, 'Tap again']);
    jest.advanceTimersByTime(3000);
    expect(button.textContent).toBe('Start over');
    button.click();
    expect(runs).toBe(0);
    jest.advanceTimersByTime(500);
    button.click();
    expect([runs, button.textContent]).toEqual([1, 'Start over']);
    // The new run needs two taps again.
    jest.advanceTimersByTime(500);
    button.click();
    expect(runs).toBe(1);
});

test('a thumb that bounces counts once', () => {
    again.show(true);
    button.click();
    jest.advanceTimersByTime(100);
    button.click();
    expect(runs).toBe(0);
    jest.advanceTimersByTime(400);
    button.click();
    expect(runs).toBe(1);
});

test('it is there only during a run, and forgets a tap from the last one', () => {
    expect(button.style.display).toBe('none');
    again.show(true);
    expect(button.style.display).toBe('');
    button.click();
    // Showing it in every tick must not forget the first tap.
    again.show(true);
    expect(button.textContent).toBe('Tap again');
    again.show(false);
    again.show(true);
    jest.advanceTimersByTime(500);
    button.click();
    expect(runs).toBe(0);
});

test('it works while another finger steers', () => {
    again.show(true);
    const touch = (type: string, on: Element, pointerId: number) =>
        on.dispatchEvent(
            Object.assign(new MouseEvent(type, { bubbles: true }), {
                pointerType: 'touch',
                pointerId,
                isPrimary: pointerId === 1,
            }),
        );
    touch('pointerdown', document.body, 1);
    for (let tap = 0; tap < 2; tap++) {
        touch('pointerdown', button, 2);
        touch('pointerup', button, 2);
        jest.advanceTimersByTime(500);
    }
    expect(runs).toBe(1);
});
