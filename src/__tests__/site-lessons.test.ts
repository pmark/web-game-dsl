/**
 * Keeps the lessons true: every step is a game that runs, the last one is the
 * finished game, and what they show can be written.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { lessons } from '../../site/lessons/all';
import {
    type Lesson,
    changes,
    difference,
    nameOf,
    stagesOf,
} from '../../site/lessons/lesson';
import { pageParts, plainText } from '../../site/lessons/write';
import { type GameSpec, parseGameSpec } from '../gamespec/spec';
import { playOut } from '../gamespec/trials';

const root = resolve(__dirname, '../..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const each = lessons.map((lesson) => [lesson.id, lesson] as const);
const PARTS = [
    'paths',
    'statuses',
    'kinds',
    'spawns',
    'commands',
    'contacts',
    'proximity',
    'timers',
    'transitions',
    'outcomes',
] as const;
/** Half a minute. */
const plays = (lesson: Lesson, spec: GameSpec) =>
    playOut(
        spec,
        lesson.bot?.() ?? (() => undefined),
        30 * lesson.ticksPerSecond,
    );

test('every game on the homepage has a lesson, in the same order', () => {
    const listed = [...read('site/games.mjs').matchAll(/ id: '(.+)'/g)];
    expect(lessons.map(({ id }) => id)).toEqual(listed.map(([, id]) => id));
});

describe.each(each)('the lesson for %s', (id, lesson) => {
    const stages = stagesOf(lesson);

    test('ends with the finished game', () => {
        expect(parseGameSpec(stages[stages.length - 1])).toEqual(
            parseGameSpec(lesson.spec),
        );
    });

    test('has a bot that can play every step and every twist', () => {
        for (const stage of stages) plays(lesson, stage);
        for (const { change } of lesson.twists)
            if (change) plays(lesson, change(lesson.spec));
    });

    test('has steps and twists that lead to the rules they say', () => {
        const texts = (list: readonly object[] = []) =>
            list.map((entry) => JSON.stringify(entry)).sort();
        const pairs: [GameSpec, GameSpec][] = [
            ...stages.slice(1).map((after, i) => [stages[i], after] as const),
            ...lesson.twists.flatMap(({ change }) =>
                change ? [[lesson.spec, change(lesson.spec)] as const] : [],
            ),
        ].map(([before, after]) => [before, after]);
        for (const [before, after] of pairs) {
            const all = difference(before, after);
            for (const part of PARTS) {
                const list = [...((before[part] ?? []) as readonly object[])];
                for (const { entry, old } of all.filter(
                    (one) => one.part === part,
                )) {
                    if (!old) list.push(entry);
                    else {
                        // The name in the text has to mean only one rule.
                        const named = list.filter(
                            (one) => nameOf({ ...one }) === nameOf(old),
                        );
                        expect(named).toEqual([old]);
                        list.splice(list.indexOf(named[0]), 1, entry);
                    }
                }
                // Another map or another set of powers may leave things out.
                if (part !== 'spawns' || stages.includes(after))
                    expect(texts(list)).toEqual(
                        texts(after[part] as readonly object[]),
                    );
            }
        }
    });

    test('has a bot that does something', () => {
        const idle = { ...lesson, bot: undefined };
        expect(plays(lesson, lesson.spec).end).not.toEqual(
            plays(idle, lesson.spec).end,
        );
    });

    test('shows something new in every step and every twist', () => {
        lesson.steps.forEach(({ source, says }, i) => {
            const lines = changes(stages[i - 1], stages[i]);
            expect(
                lines.some(({ fresh }) => fresh) || source || says,
            ).toBeTruthy();
        });
        for (const { change, shows } of lesson.twists)
            expect(
                shows ??
                    (change &&
                        changes(lesson.spec, change(lesson.spec)).some(
                            ({ fresh }) => fresh,
                        )),
            ).toBeTruthy();
    });

    test('has files that exist, and a game to start from', () => {
        for (const file of Object.keys(lesson.files))
            expect(read(`demos/${id}/${file}`)).toBeTruthy();
        // Only a game that the scaffold draws can be copied.
        expect(read(`demos/${lesson.copy}/game.ts`)).toContain(
            'game: GameDefinition',
        );
    });

    test('can be written for people and for agents', () => {
        const text = plainText(lesson, read);
        const page = Object.values(pageParts(lesson, read)).join('\n');
        for (const { title, about } of [...lesson.steps, ...lesson.twists]) {
            expect(text).toContain(title);
            expect(text).toContain(about);
        }
        expect(`${text}${page}`).not.toMatch(/undefined|\[object/);
        expect(read('llms.txt')).toContain(`/learn/${id}.md`);
        expect(read('README.md')).toContain(`/learn/${id}/`);
    });
});

test('a rule waits until everything that it names is there', () => {
    const [first, second] = stagesOf(
        lessons.find(({ id }) => id === 'sheepdog') as Lesson,
    );
    expect(first.contacts.map(({ first: one }) => one)).toEqual(['dog']);
    const sheep = second.kinds.find(({ id }) => id === 'sheep');
    expect(sheep?.movement).toEqual([
        expect.objectContaining({ type: 'flee', target: 'dog' }),
        expect.objectContaining({ type: 'seek', target: 'meadow' }),
    ]);
});
