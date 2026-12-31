/** @jest-environment jsdom */
import { createLevelGrid } from '../gamespec/levelGrid.js';

const tiles = (shown: Element) =>
    [...shown.querySelectorAll(':scope > div button')].map(
        (one) => one.textContent,
    );
const press = (shown: Element, name: string) =>
    shown.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)?.click();

test('has a tile for each level that was reached, and plays the one tapped', () => {
    const picked: number[] = [];
    const grid = createLevelGrid(
        (level) => picked.push(level),
        (level) => (level === 2 ? 'Thin Ice' : undefined),
    );
    const shown = grid.show(3);
    expect(tiles(shown)).toEqual(['1', '2', '3']);
    expect(shown.querySelector('nav')).toBeNull();
    expect(shown.querySelector('[aria-current]')?.textContent).toBe('3');
    press(shown, 'Level 2, Thin Ice');
    press(shown, 'Level 1');
    expect(picked).toEqual([2, 1]);
});

test('turns pages, and opens at the level of now', () => {
    const grid = createLevelGrid(() => {});
    const shown = grid.show(45, 21);
    expect(tiles(shown)[0]).toBe('21');
    expect(tiles(shown)).toHaveLength(20);
    press(shown, 'Later levels');
    expect(tiles(shown)).toEqual(['41', '42', '43', '44', '45']);
    expect(
        shown.querySelector<HTMLButtonElement>('[aria-label="Later levels"]')
            ?.disabled,
    ).toBe(true);
    press(shown, 'Earlier levels');
    press(shown, 'Earlier levels');
    expect(tiles(shown)[0]).toBe('1');
    // A full page needs no second one.
    expect(grid.show(20).querySelector('nav')).toBeNull();
});
