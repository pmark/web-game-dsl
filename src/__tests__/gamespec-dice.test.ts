/** @jest-environment jsdom */
import { createDice } from '../gamespec/dice';

const make = (go?: string) => {
    const start = jest.fn();
    const dice = createDice({
        label: 'Keep number',
        about: 'Every number builds a different keep.',
        seed: 42,
        start,
        go,
    });
    document.body.replaceChildren(dice.element);
    const find = <T extends Element>(what: string) =>
        dice.element.querySelector(what) as T;
    return {
        ...dice,
        start,
        box: find<HTMLInputElement>('input'),
        die: find<HTMLButtonElement>('button[type=button]'),
        go: find<HTMLButtonElement>('button[type=submit]'),
    };
};
afterEach(() => jest.restoreAllMocks());

test('rolling picks a new number and starts nothing', () => {
    const { box, die, seed, start } = make();
    expect(seed()).toBe(42);
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    die.click();
    expect(box.value).toBe('500000');
    expect(seed()).toBe(500000);
    expect(start).not.toHaveBeenCalled();
});

test('the go button starts the number that is showing', () => {
    const { box, go, start } = make('Play this keep');
    box.value = '1234';
    go.click();
    expect(start).toHaveBeenCalledWith(1234);
});

test('anything typed becomes a number from 0 to 999999', () => {
    const { box, seed } = make();
    for (const [typed, number] of [
        ['', 0],
        ['12 34', 1234],
        ['-7', 7],
        ['abc', 0],
    ] as const) {
        box.value = typed;
        expect(seed()).toBe(number);
    }
});

test('the die has a name for screen readers, and the box has its label', () => {
    const { box, die, go } = make();
    expect(die.getAttribute('aria-label')).toBe('Roll a new keep number');
    expect(box.labels?.[0].textContent).toBe('Keep number');
    expect(go).toBeNull();
});
