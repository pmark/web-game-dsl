import { atOnce } from '../../src/gamespec/levelMaker';
import { playOut } from '../../src/gamespec/trials';
import { runner } from './route';
import { rules } from './spec';
import { judge, streetFor } from './streets';
import { TOUR } from './tour';

/** Every third level. */
const LEVELS = Array.from({ length: 32 }, (_, i) => 1 + i * 3);

test('a hundred levels have a name and a mix of their own', () => {
    expect(TOUR).toHaveLength(100);
    const mixes = TOUR.map(({ parts, twists }) =>
        [[...parts].sort(), [...twists].sort()].join('|'),
    );
    expect(new Set(TOUR.map(({ name }) => name)).size).toBe(100);
    expect(mixes.filter((mix, i) => mixes.indexOf(mix) !== i)).toEqual([]);
});

// `streetFor` throws if its own bot can't win any draft.
test('streets from all over the tour can be won, and they get harder', () => {
    const eased = LEVELS.map((level) => {
        const about = atOnce(judge(streetFor(level, 1000 + level), level));
        return about?.ease ?? 0;
    });
    expect(Math.min(...eased)).toBeGreaterThan(0);
    const mean = (from: number) =>
        eased.slice(from, from + 8).reduce((sum, ease) => sum + ease, 0) / 8;
    const [a, b, c, d] = [0, 8, 16, 24].map(mean);
    expect(a).toBeGreaterThan(b + 0.1);
    expect(b).toBeGreaterThan(c + 0.05);
    expect(c).toBeGreaterThan(d + 0.05);
}, 120_000);

/** With other luck than above, and some that come after the tour. */
const SOME = [
    1, 2, 5, 8, 13, 20, 30, 42, 47, 51, 60, 66, 78, 88, 98, 100, 101, 137, 250,
];
test.each(SOME)('a bot that starts afresh wins level %i', (level) => {
    const made = streetFor(level, 5000 + level);
    const { result, end } = playOut(rules(made), runner(made), 400);
    expect(result).toBe('won');
    // It may pick up the heart on its way.
    expect(end.counters.tries).toBeGreaterThanOrEqual(3);
    expect(end.counters.time).toBeGreaterThan(0);
});
