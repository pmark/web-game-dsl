import {
    createLevelMaker,
    easeCurve,
    ramp,
    readRecipes,
} from '../gamespec/levelMaker';

/** A gap to jump. Less than 1 can't be done. */
const options = {
    draft: (_: number, random: { next: () => number }) => ({
        gap: random.next() * 5,
    }),
    judge: ({ gap }: { gap: number }) =>
        gap < 1 ? undefined : { ease: gap / 5 },
    eases: easeCurve({ from: 0.9, to: 0.3 }),
};

test('reads a level from each line', () => {
    expect(
        readRecipes('\n First Dash: car\nNight: train  car | rush two\n'),
    ).toEqual([
        { name: 'First Dash', parts: ['car'], twists: [] },
        { name: 'Night', parts: ['train', 'car'], twists: ['rush', 'two'] },
    ]);
    expect(() => readRecipes('no colon')).toThrow('Name: part');
});

test('dials and the ease go from the first level to the last', () => {
    expect([1, 100, 500].map((level) => ramp(level, 2, 4))).toEqual([2, 4, 4]);
    const ease = easeCurve({ from: 0.9, to: 0.1 });
    expect(ease(1)).toBeCloseTo(0.99);
    expect(ease(100)).toBeCloseTo(0.09);
    // A new chapter starts easier than the last one ended.
    expect(ease(11)).toBeGreaterThan(ease(10));
    expect(ease(21)).toBeLessThan(ease(11));
});

test('keeps a level that can be won and is near the right ease', () => {
    const maker = createLevelMaker(options);
    for (const level of [1, 40, 100, 1000]) {
        const { gap } = maker.make(level, 7);
        expect(gap).toBeGreaterThanOrEqual(1);
        expect(Math.abs(gap / 5 - options.eases(level))).toBeLessThan(0.25);
        expect(maker.make(level, 7)).toEqual({ gap });
    }
});

test('a level that no bot can win is never kept', () => {
    const maker = createLevelMaker({
        ...options,
        proven: ({ gap }) => gap > 3,
    });
    for (let seed = 1; seed < 30; seed++)
        expect(maker.make(60, seed).gap).toBeGreaterThan(3);
    const none = createLevelMaker({ ...options, proven: () => false });
    expect(() => none.make(1, 1)).toThrow('level 1 can be won');
});

test('work that yields gives the same level, also when it was thought up ahead', () => {
    jest.useFakeTimers();
    const slow = createLevelMaker({
        ...options,
        *judge(made: { gap: number }) {
            yield;
            return options.judge(made);
        },
    });
    const now = createLevelMaker(options).make(9, 4);
    expect(slow.make(9, 4)).toEqual(now);
    slow.ahead(9, 4);
    jest.runAllTimers();
    expect(slow.make(9, 4)).toEqual(now);
    jest.useRealTimers();
});

test('picks found ahead of time need no judging, and say when they are out of date', () => {
    const finder = createLevelMaker(options);
    const picks = [1, 2, 3].map((level) => finder.pick(level));
    const judge = jest.fn(options.judge);
    const maker = createLevelMaker({ ...options, judge, picks });
    expect(maker.make(2, 99)).toEqual(finder.make(2, 1));
    expect(judge).not.toHaveBeenCalled();
    expect(maker.stale()).toEqual([]);
    expect(maker.stale(4)).toEqual([4]);
    const changed = createLevelMaker({
        ...options,
        judge: ({ gap }) => ({ ease: gap / 6 }),
        picks,
    });
    expect(changed.stale()).toEqual([1, 2, 3]);
});

test('an ease of 0 is a level that nobody can win', () => {
    const maker = createLevelMaker({
        draft: (_, random) => ({ open: random.next() < 0.3 }),
        judge: ({ open }) => ({ ease: open ? 0.9 : 0 }),
        eases: easeCurve({ from: 0.9, to: 0.1 }),
    });
    for (let level = 60; level <= 100; level++)
        expect(maker.make(level, 5).open).toBe(true);
});

test('says so when no draft can be won, also after thinking ahead', () => {
    jest.useFakeTimers();
    const maker = createLevelMaker({ ...options, judge: () => undefined });
    maker.ahead(3, 1);
    jest.runAllTimers();
    expect(() => maker.make(3, 1)).toThrow('level 3 can be won');
    jest.useRealTimers();
});
