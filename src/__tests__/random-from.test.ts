import { randomFrom } from '../gamespec/random';

const list = ['a', 'b', 'c', 'd', 'e'];

test('picks are items of the list, and the same for the same seed', () => {
    const picks = (seed: number) => {
        const { pick } = randomFrom(seed, 'picks');
        return Array.from({ length: 50 }, () => pick(list));
    };
    expect(picks(1)).toEqual(picks(1));
    expect(picks(1)).not.toEqual(picks(2));
    expect([...new Set(picks(1))].sort()).toEqual(list);
});

test('some takes different items, at most all, and leaves the list alone', () => {
    const from = [...list];
    const taken = randomFrom(1).some(from, 3);
    expect(new Set(taken).size).toBe(3);
    expect(randomFrom(1).some(from, 9).sort()).toEqual(list);
    expect(randomFrom(1).some([], 2)).toEqual([]);
    expect(from).toEqual(list);
});
