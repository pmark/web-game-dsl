/** Writes a lesson, as a page for people and as plain text for agents. */
import type { Excerpt, Lesson, Line, Step } from './lesson';
import { changes, stagesOf } from './lesson';

/** Gives the text of a file of the library. */
export type Read = (file: string) => string;

const REPOSITORY = 'https://github.com/pmark/web-game-dsl';
const SITE = 'https://pmark.github.io/web-game-dsl/';

/** The lines of a file that an excerpt names, moved to the left edge. */
export function cut(read: Read, { file, from, to }: Excerpt): string {
    const lines = read(file).split('\n');
    const start = lines.findIndex((line) => line.includes(from));
    const more = lines
        .slice(start + 1)
        .findIndex((line) => line.startsWith(to) || line.includes(to));
    if (start < 0 || (more < 0 && from !== to))
        throw new Error(`${file} has no lines from "${from}" to "${to}"`);
    const found = lines.slice(
        start,
        from === to ? start + 1 : start + more + 2,
    );
    const edge = Math.min(
        ...found.filter(Boolean).map((line) => line.search(/\S/)),
    );
    return found.map((line) => line.slice(edge)).join('\n');
}

const fresh = (text: string): Line[] =>
    text.split('\n').map((line) => ({ text: line, fresh: true }));

type Code = Readonly<{ from?: string; lines: readonly Line[] }>;

/** The code of a step: where it is written, and the rules that it makes. */
function codeOf(
    { source = [], says }: Step,
    rules: readonly Line[],
    read: Read,
): Code[] {
    return [
        ...source.map((one) => ({
            from: one.file,
            lines: fresh(cut(read, one)),
        })),
        ...(rules.length > 0 ? [{ lines: rules }] : []),
        ...(says ? [{ from: 'What it says', lines: fresh(says()) }] : []),
    ];
}

/** Everything that both ways of writing need. */
function readLesson(lesson: Lesson, read: Read) {
    const stages = stagesOf(lesson);
    const last = stages[stages.length - 1];
    return {
        steps: lesson.steps.map((step, i) => ({
            ...step,
            code: codeOf(
                step,
                lesson.borrowed ? [] : changes(stages[i - 1], stages[i]),
                read,
            ),
        })),
        twists: lesson.twists.map((twist) => ({
            ...twist,
            code: [
                {
                    lines: twist.shows
                        ? fresh(twist.shows)
                        : twist.change
                          ? changes(last, twist.change(lesson.spec))
                          : [],
                },
            ],
        })),
    };
}

/** How to start a game folder from this one. */
export const commandsFor = ({ copy }: Lesson) =>
    `git clone ${REPOSITORY}.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from ${copy}
cd ../my-game
npm install
npm run dev`;

/** What to say to a coding agent. */
export const promptFor = ({ id, ask }: Lesson) =>
    `Read ${SITE}llms.txt and follow it to set up Web Game DSL. Then read ${SITE}learn/${id}.md and use it to make ${ask}.`;

const escapeHtml = (text: string) =>
    text.replace(
        /[&<>"]/g,
        (c) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
    );
const words = (text: string) =>
    escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');

const block = ({ from, lines }: Code) =>
    `${
        from ? `<p class="from">${escapeHtml(from)}</p>\n` : ''
    }<pre tabindex="0"><code>${lines
        .map(
            ({ text, fresh: isNew }) =>
                `<span${isNew ? '' : ' class="old"'}>${escapeHtml(text).replace(
                    /'[^'\n]*'/g,
                    (value) => `<i>${value}</i>`,
                )}</span>`,
        )
        .join('\n')}</code></pre>`;

const items = (
    all: readonly Readonly<{
        title: string;
        about: string;
        look?: string;
        code: readonly Code[];
    }>[],
    open: boolean,
) =>
    all
        .map(
            ({ title, about, look, code }, i) => `
<li${
                open && i === 0 ? ' class="in"' : ''
            }><button type="button" aria-expanded="${
                open && i === 0
            }">${escapeHtml(title)}</button>
<div><p>${words(about)}</p>${look ? `\n<p class="look">${words(look)}</p>` : ''}
${code.map(block).join('\n')}</div></li>`,
        )
        .join('');

/** The parts of a lesson's page. */
export function pageParts(lesson: Lesson, read: Read) {
    const { steps, twists } = readLesson(lesson, read);
    return {
        GAME: escapeHtml(lesson.game),
        ID: lesson.id,
        SHOWS: escapeHtml(lesson.shows),
        KEYS: lesson.leads ? ', or use the arrow keys' : '',
        IDEA: words(lesson.idea),
        STEPS: items(steps, true),
        TWISTS: items(twists, false),
        BORROW: lesson.borrow
            .map((idea) => `\n<li>${words(idea)}</li>`)
            .join(''),
        FILES: Object.entries(lesson.files)
            .map(
                ([file, what]) =>
                    `\n<li><a href="${REPOSITORY}/blob/main/demos/${
                        lesson.id
                    }/${file}">${file}</a>: ${words(what)}</li>`,
            )
            .join(''),
        COPIES:
            lesson.copy === lesson.id
                ? 'Or start from a copy of it yourself. You need Git and Node.js 20 or newer.'
                : `Its page is made by hand, so a new game can’t start from a copy of it. Start from ${escapeHtml(
                      TITLES[lesson.copy] ?? lesson.copy,
                  )} instead, and bring over the rules that you want. You need Git and Node.js 20 or newer.`,
        COMMANDS: escapeHtml(commandsFor(lesson)),
        PROMPT: escapeHtml(promptFor(lesson)),
    };
}

const TITLES: Readonly<Record<string, string>> = {
    'honey-hurry': 'Honey Hurry',
    sheepdog: 'Sheepdog',
};

/** A lesson as Markdown. */
export function plainText(lesson: Lesson, read: Read): string {
    const { steps, twists } = readLesson(lesson, read);
    const fence = ({ from, lines }: Code) =>
        `${from ? `From ${from}:\n\n` : ''}\`\`\`ts\n${lines
            .map(({ text }) => text)
            .join('\n')}\n\`\`\`\n`;
    const quote = (codes: readonly Code[]) => codes.map(fence).join('\n');
    const copies = lesson.copy === lesson.id;
    return `# How to make a game like ${lesson.game}

> ${lesson.shows}. ${lesson.idea}

- Play it: ${SITE}${lesson.id}/
- The same lesson as a page, where each step can be played: ${SITE}learn/${
        lesson.id
    }/
- Source: ${REPOSITORY}/tree/main/demos/${lesson.id}
- It runs at ${lesson.ticksPerSecond} ticks a second. Speeds are arena units per tick, and durations are ticks.

${
    lesson.borrowed
        ? 'Each step runs by itself. After the last one you have the whole game.'
        : `Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under \`// Changed: …\` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.`
}

## Build it step by step

${steps
    .map(
        ({ title, about, look, code }, i) =>
            `### ${i + 1}. ${title}\n\n${about}\n\n${quote(
                code,
            )}\nLook: ${look}\n`,
    )
    .join('\n')}
## Make it your own

Each of these is one change to the finished game.

${twists
    .map(
        ({ title, about, code }) =>
            `### ${title}\n\n${about}\n\n${quote(code)}`,
    )
    .join('\n')}
## The same idea in other games

${lesson.borrow.map((idea) => `- ${idea}`).join('\n')}

## Its files

${Object.entries(lesson.files)
    .map(
        ([file, what]) =>
            `- [${file}](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/${lesson.id}/${file}): ${what}`,
    )
    .join('\n')}

## Start your own

${
    copies
        ? 'This makes a game folder from a copy of it:'
        : `Its page is made by hand, so \`--from ${lesson.id}\` isn't possible. Start from \`${lesson.copy}\`, and bring over the rules that you want:`
}

\`\`\`sh
${commandsFor(lesson)}
\`\`\`

${SITE}llms.txt has the whole path, with what to check before you hand a game over.
`;
}
