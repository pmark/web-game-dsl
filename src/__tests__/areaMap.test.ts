/** @jest-environment jsdom */
import { type AreaMap, createAreaMap } from '../gamespec/areaMap.js';
import { openRecord } from '../gamespec/record.js';
import { createWorldMap } from '../gamespec/worldMap.js';

const world = {
    start: 'gate',
    nodes: [
        { id: 'gate', name: 'Old Gate', next: ['keep', 'cave'] },
        { id: 'keep', name: 'Keep', next: [] },
        { id: 'cave', name: 'Cave', next: [] },
    ],
};
const picture = { file: 'x.png' };
const map: AreaMap = {
    rows: ['K..C', '.~..', '.G..'],
    legend: {
        '.': null,
        '~': { picture },
        G: { place: 'gate', picture, size: 2 },
        K: { place: 'keep', picture },
        C: { place: 'cave', picture },
    },
    floor: '#123',
    road: '#fff',
};
const marks = { most: 3, color: 'gold' };

test('shows what is open, what comes next and how well each was won', () => {
    const journey = createWorldMap(world);
    const picked: string[] = [];
    const area = createAreaMap(map, world, (id) => picked.push(id), marks);
    const look = () => area.show(journey.snapshot(), 'Go!');
    const button = (id: string) =>
        look().querySelector(`[data-place=${id}]`) as HTMLButtonElement;
    const roads = () => look().querySelectorAll('path[data-open]').length;

    expect(button('gate').hasAttribute('data-next')).toBe(true);
    expect(button('keep').disabled).toBe(true);
    expect(roads()).toBe(0);
    button('keep').click();
    button('gate').click();
    expect(picked).toEqual(['gate']);

    journey.enter('gate');
    journey.finish('won', 2);
    expect(roads()).toBe(2);
    expect(button('cave').disabled).toBe(false);
    expect(button('keep').hasAttribute('data-next')).toBe(true);
    expect(button('gate').disabled).toBe(false);
    const dots = button('gate').querySelector('[data-dots]');
    expect(dots?.getAttribute('aria-label')).toBe('2 of 3');
    expect(button('gate').style.left).toBe('37.5%');
    expect(button('gate').style.width).toBe('50%');
    expect(look().textContent).toContain('Go!');
});

test('says everything that is wrong with a drawing', () => {
    const wrong = { ...map, rows: ['G..G', 'K?'] };
    expect(() => createAreaMap(wrong, world, () => {})).toThrow(
        /row 1 has 2 letters[\s\S]*"\?"[\s\S]*"gate" is drawn 2 times[\s\S]*"cave" is drawn 0 times/,
    );
});

describe('a record', () => {
    beforeEach(() => localStorage.clear());
    test('is there on the next visit, and is each game’s own', () => {
        expect(openRecord('a').read()).toBeUndefined();
        openRecord('a').write({ v: 1 });
        expect(openRecord('a').read()).toEqual({ v: 1 });
        expect(openRecord('b').read()).toBeUndefined();
    });
    test('that is damaged counts as none', () => {
        openRecord('a').write(1);
        localStorage.setItem(localStorage.key(0) ?? '', '{oh');
        expect(openRecord('a').read()).toBeUndefined();
    });
    test('lasts until the page closes where nothing may be stored', () => {
        const spies = (['getItem', 'setItem'] as const).map((name) =>
            jest.spyOn(Storage.prototype, name).mockImplementation(() => {
                throw new Error('blocked');
            }),
        );
        const record = openRecord('a');
        record.write([1]);
        expect(record.read()).toEqual([1]);
        for (const spy of spies) spy.mockRestore();
    });
});
