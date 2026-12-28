/** A live count on the page of what a game is about, such as each side's size. */
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Selector } from './spec.js';

/**
 * One thing to count. Give it exactly one of `of`, `counter` and `until`.
 *
 * @ideas how many are left on each side; population of a species; score with a goal; countdown; warning when something runs low
 * @example { label: 'Minnows', of: 'minnow', color: '#6fd0ff', low: 3 }
 */
export type TallyItem = Readonly<{
    /** What to call it. */
    label: string;
    /** Counts living entities of this kind, or with this tag. */
    of?: Selector;
    /** Shows this counter. */
    counter?: string;
    /** Counts down to this tick, in seconds. */
    until?: number;
    /** The color of its dot. Leave it out for no dot. */
    color?: string;
    /** Shows `/ goal` after the number. Name a counter that holds it when each level asks for more. */
    goal?: number | string;
    /** Warns when the number is this or less. */
    low?: number;
    /** Warns when the number is this or more. */
    high?: number;
    /** Shows an arrow while the number is rising or falling. */
    trend?: true;
}>;

/**
 * What to show for one item now.
 *
 * @plain
 */
export type Count = Readonly<{
    /** The item's own label. */
    label: string;
    /** The number, without its goal. */
    value: number;
    /** What to print, such as `4 / 12` or `1:05`. */
    text: string;
    /** Whether it is past `low` or `high`. */
    warns: boolean;
}>;

/** How many entities match a kind or a tag, also one from a status. */
export function countOf(
    spec: GameSpec,
    { entities }: Pick<GameSnapshot, 'entities'>,
    wanted: Selector,
): number {
    const kinds = new Set(
        spec.kinds
            .filter(({ id, tags }) => id === wanted || tags?.includes(wanted))
            .map(({ id }) => id),
    );
    const statuses = new Set(
        spec.statuses
            ?.filter(({ tags }) => tags?.includes(wanted))
            .map(({ id }) => id),
    );
    return entities.filter(
        ({ kind, statuses: has }) =>
            kinds.has(kind) || has?.some((id) => statuses.has(id)),
    ).length;
}

/** Reads every item from a snapshot, for a page that shows them its own way. */
export function readTally(
    spec: GameSpec,
    items: readonly TallyItem[],
    now: GameSnapshot,
    ticksPerSecond = 12,
): Count[] {
    return items.map(({ label, of, counter, until, goal, low, high }) => {
        let value: number;
        if (of !== undefined) value = countOf(spec, now, of);
        else if (counter !== undefined) value = now.counters[counter];
        else
            value = Math.ceil(
                Math.max(0, (until ?? 0) - now.tick) / ticksPerSecond,
            );
        const clock = `${Math.floor(value / 60)}:${String(value % 60).padStart(
            2,
            '0',
        )}`;
        const number =
            until === undefined ? String(Math.round(value * 10) / 10) : clock;
        return {
            label,
            value,
            text:
                goal === undefined
                    ? number
                    : `${number} / ${
                          typeof goal === 'string' ? now.counters[goal] : goal
                      }`,
            warns:
                (low !== undefined && value <= low) ||
                (high !== undefined && value >= high),
        };
    });
}

/** Throws if an item counts nothing, or something the game doesn't have. */
export function checkTally(spec: GameSpec, items: readonly TallyItem[]) {
    const known = new Set([
        ...spec.kinds.flatMap(({ id, tags = [] }) => [id, ...tags]),
        ...(spec.statuses ?? []).flatMap(({ tags = [] }) => tags),
    ]);
    items.forEach((item, i) => {
        const { label, of, counter, until, goal } = item;
        const wrong = (expected: string) => {
            throw new TypeError(
                `Invalid tally at tally[${i}]: expected ${expected}`,
            );
        };
        if (!label) wrong('a label');
        if ([of, counter, until].filter((v) => v !== undefined).length !== 1)
            wrong('exactly one of of, counter and until');
        if (of !== undefined && !known.has(of))
            wrong(`a kind or tag of the game, but got "${of}"`);
        for (const name of [counter, goal])
            if (typeof name === 'string' && !Object.hasOwn(spec.counters, name))
                wrong(`a counter of the game, but got "${name}"`);
    });
}

const STYLE = `
[data-tally] { display: flex; flex-wrap: wrap; gap: 2px 8px; margin: 0; font-variant-numeric: tabular-nums; line-height: 1.15; }
[data-tally] > div { display: grid; grid-template-columns: auto auto; justify-content: start; align-items: center; column-gap: 5px; padding: 2px 4px; border-radius: 6px; }
[data-tally] i { width: 8px; height: 8px; border-radius: 50%; }
[data-tally] dt { font-size: 12px; opacity: .85; }
[data-tally] dt:first-child { grid-column: 1 / -1; }
[data-tally] dd { grid-column: 1 / -1; margin: 0; font-size: 19px; font-weight: 800; white-space: nowrap; }
[data-screen=beside] [data-tally] { flex-direction: column; gap: 10px; }
[data-tally] .warns { background: #c8321e; color: #fff; }`;

/** How many seconds back an arrow looks. */
const TREND_SECONDS = 4;

/**
 * Puts the count in `host`. Call `show` after each tick, and `clear` when a
 * new run loads. It touches the page only where a number changed.
 */
export function createTally(
    host: HTMLElement,
    spec: GameSpec,
    items: readonly TallyItem[],
    ticksPerSecond = 12,
) {
    checkTally(spec, items);
    const style = document.createElement('style');
    style.textContent = STYLE;
    const list = document.createElement('dl');
    list.dataset.tally = '';
    const cells = items.map(({ label, color }) => {
        const row = document.createElement('div');
        if (color) {
            const dot = document.createElement('i');
            dot.style.background = color;
            row.append(dot);
        }
        const name = document.createElement('dt');
        name.textContent = label;
        const value = document.createElement('dd');
        row.append(name, value);
        list.append(row);
        return { row, value };
    });
    host.replaceChildren(style, list);
    /** The last few seconds of numbers, oldest first. */
    let past: number[][] = [];

    /** Shows the numbers of this tick. */
    function show(now: GameSnapshot) {
        const counts = readTally(spec, items, now, ticksPerSecond);
        past.push(counts.map(({ value }) => value));
        if (past.length > TREND_SECONDS * ticksPerSecond) past.shift();
        counts.forEach(({ value, text, warns }, i) => {
            const change = items[i].trend ? value - past[0][i] : 0;
            const arrow = change > 0 ? ' ▲' : change < 0 ? ' ▼' : '';
            const cell = cells[i];
            if (cell.value.textContent !== text + arrow)
                cell.value.textContent = text + arrow;
            cell.row.classList.toggle('warns', warns);
        });
    }
    /** Forgets the last run, so that its numbers don't make arrows. */
    function clear() {
        past = [];
    }
    return { show, clear };
}
