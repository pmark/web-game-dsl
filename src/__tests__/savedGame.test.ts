import { createSavedGame } from '../gamespec/savedGame.js';

type Run = { level: number; score: number };
const open = (name: string) =>
    createSavedGame<Run>(name, {
        read: (stored) =>
            Number.isInteger((stored as Run | null)?.level)
                ? (stored as Run)
                : undefined,
        far: ({ level }) => level,
    });

test('a game is there until it is over', () => {
    const saved = open('one');
    expect(saved.read()).toBeUndefined();
    saved.begin();
    saved.keep({ level: 2, score: 10 });
    saved.keep({ level: 3, score: 20 });
    expect(open('one').read()).toEqual({ level: 3, score: 20 });
    saved.end();
    expect(open('one').read()).toBeUndefined();
});

test('a new game only replaces one that it has overtaken', () => {
    const saved = open('two');
    const far = { level: 5, score: 50 };
    saved.begin();
    saved.keep(far);

    saved.begin();
    expect(saved.keep({ level: 5, score: 1 })).toBeUndefined();
    saved.end();
    expect(saved.read()).toEqual(far);

    saved.begin();
    expect(saved.keep({ level: 6, score: 2 })).toEqual(far);
    expect(saved.read()).toEqual({ level: 6, score: 2 });
});

test('a game that goes on is saved again, and ends for good', () => {
    const saved = open('three');
    saved.keep({ level: 4, score: 4 });
    const later = open('three');
    later.begin(true);
    // As after a crash, which costs something but goes no farther.
    later.keep({ level: 4, score: 1 });
    expect(later.read()).toEqual({ level: 4, score: 1 });
    later.end();
    expect(later.read()).toBeUndefined();
});

test('a tab that was left open never undoes what another one did', () => {
    const far = { level: 12, score: 120 };
    for (const ends of [false, true]) {
        const name = `tabs ${ends}`;
        const old = open(name);
        old.begin();
        old.keep({ level: 3, score: 30 });
        const later = open(name);
        later.begin(true);
        later.keep(far);

        if (ends) old.end();
        else old.keep({ level: 4, score: 40 });
        expect(open(name).read()).toEqual(far);
    }
});
