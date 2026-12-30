/** Plays the steps of a lesson on its page, for a person or a bot. */
import { createStick } from '../../src/gamespec/pilot';
import { play } from '../../src/gamespec/play';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { readTally } from '../../src/gamespec/tally';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, type Painter, idsOf, stagesOf } from './lesson';

/** How long the end of a run stays up before the next one. */
const BETWEEN_MS = 1600;
/** The bot comes back once nobody has played for this long. */
const IDLE_MS = 6000;

function find<T extends Element>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) throw new Error(`The page has no ${selector}`);
    return found;
}

export function show(lesson: Lesson) {
    const canvas = find<HTMLCanvasElement>('#game');
    const floor = find<HTMLCanvasElement>('#floor');
    const output = find<HTMLOutputElement>('output');
    const pause = find<HTMLButtonElement>('#pause');
    const shelf = find<HTMLElement>('#tools');
    const buttons = [
        ...document.querySelectorAll<HTMLButtonElement>('.steps button'),
    ];
    const stages: readonly GameSpec[] = [
        ...stagesOf(lesson),
        ...lesson.twists.map(({ change }) =>
            change ? change(lesson.spec) : lesson.spec,
        ),
    ];
    if (buttons.length !== stages.length)
        throw new Error('A step has no button');
    const { width, height } = stages[0].arena;
    const frame = find<HTMLElement>('.stage-frame');
    frame.style.aspectRatio = `${width} / ${height}`;
    frame.style.setProperty('--shape', `${width / height}`);

    let step = 0;
    let painter: Painter;
    let unit = 0;
    let bot: Player | undefined;
    let touchedAt = Number.NEGATIVE_INFINITY;
    let holding = false;
    const taken = () => holding || performance.now() - touchedAt < IDLE_MS;
    const touch = () => {
        touchedAt = performance.now();
    };
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    /** Paused by the button, so scrolling back doesn't start it again. */
    let stopped = calm.matches;
    let visible = false;
    /** This page pauses or resumes now, and not somebody with the P key. */
    let settling = false;
    let next: ReturnType<typeof setTimeout> | undefined;

    const { tools = [], tally = [] } = lesson;
    /** What a tap on the picture does now. */
    let chosen: (typeof tools)[number] | undefined;
    const has = (command: string) =>
        stages[step].commands?.some(({ id }) => id === command) ?? false;

    // Before `play`, so that a key is noticed before the game reads it. The rest of
    // the page still scrolls with the arrow keys, and zooms with a pinch.
    addEventListener(
        'keydown',
        (event) => {
            if (document.activeElement === canvas) touch();
            else if (event.key.startsWith('Arrow')) event.stopPropagation();
        },
        { capture: true },
    );
    addEventListener(
        'gesturestart',
        (event) => {
            if (event.target !== canvas) event.stopPropagation();
        },
        { capture: true },
    );
    const stick = lesson.stick && createStick(canvas);

    const paint = () => {
        painter?.close?.();
        painter = lesson.painter(canvas, floor, step, () => run.wake());
        painter.load(stages[step]);
        if (unit) painter.resize(unit);
    };

    const run = play(stages[0], {
        canvas,
        ticksPerSecond: lesson.ticksPerSecond,
        player: stick ? undefined : lesson.leads,
        flick: lesson.flick,
        ...(stick && {
            stick() {
                const way = stick.read();
                return way && painter.steer ? painter.steer(way) : way;
            },
        }),
        tap: () =>
            chosen?.tap
                ? { ...chosen.tap, command: chosen.command }
                : undefined,
        bot(now) {
            if (taken()) return undefined;
            return bot?.(now, run.order, run.can);
        },
        resize(size) {
            unit = size;
            painter?.resize(size);
        },
        draw: (frame) => painter?.draw(frame),
        ticked(before, after) {
            painter.ticked?.(before, after);
            tell();
        },
        changed(phase) {
            if (phase === 'over') next = setTimeout(begin, BETWEEN_MS);
            else if (!settling && !document.hidden && phase !== 'ready') {
                stopped = phase === 'paused';
                queueMicrotask(settle);
            }
        },
    });

    /** The numbers that mean something at this step. */
    function numbers(now: GameSnapshot) {
        const spec = stages[step];
        const names = new Set([
            ...idsOf(spec),
            ...spec.kinds.flatMap(({ tags = [] }) => tags),
        ]);
        const items = tally.filter(({ of, counter, until }) =>
            until === undefined
                ? names.has(of ?? counter ?? '')
                : spec.outcomes.some(({ when }) => when.type === 'tick'),
        );
        return readTally(spec, items, now, lesson.ticksPerSecond)
            .map(({ label, text }) => `${label} ${text}`)
            .join(' · ');
    }

    function tell() {
        const now = run.snapshot();
        const ends = { won: 'You win!', lost: 'Game over', running: '' };
        output.textContent = ends[now.status] || numbers(now);
        const word = run.phase() === 'playing' ? 'Pause' : 'Play';
        if (pause.textContent !== word) pause.textContent = word;
    }
    run.subscribe(tell);

    function begin() {
        clearTimeout(next);
        bot = lesson.bot?.();
        painter.load(stages[step]);
        run.load(stages[step]);
        settle();
    }

    /** Plays only while somebody can see it. */
    function settle() {
        const wanted = visible && !document.hidden && !stopped;
        const phase = run.phase();
        settling = true;
        if (wanted && phase === 'ready') run.start();
        else if (wanted ? phase === 'paused' : phase === 'playing')
            run.togglePause();
        settling = false;
        tell();
    }

    canvas.addEventListener('pointerdown', () => {
        holding = true;
        touch();
    });
    canvas.addEventListener('pointermove', (event) => {
        // A mouse that only passes over doesn't take the game.
        if (holding || event.pointerType !== 'mouse') touch();
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
        canvas.addEventListener(end, () => {
            holding = false;
        });
    pause.addEventListener('click', () => {
        stopped = run.phase() === 'playing';
        if (run.phase() === 'over') begin();
        else settle();
    });
    document.addEventListener('visibilitychange', settle);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        settle();
    }).observe(canvas);

    const keys = tools.map((tool) => {
        const key = document.createElement('button');
        key.type = 'button';
        key.textContent = tool.label;
        key.addEventListener('click', () => {
            touch();
            if (tool.tap) {
                chosen = chosen === tool ? undefined : tool;
                arrange();
                return;
            }
            const { entities } = run.snapshot();
            const command = stages[step].commands?.find(
                ({ id }) => id === tool.command,
            );
            const player = entities.find(({ kind }) => kind === lesson.leads);
            const near = ({ at }: { at: Point }) =>
                player ? Math.hypot(at.x - player.at.x, at.y - player.at.y) : 0;
            const cork = entities
                .filter(({ kind }) => kind === command?.with)
                .sort((one, two) => near(two) - near(one))[0];
            const target = entities.find(
                ({ kind }) => kind === command?.target,
            );
            if (target)
                run.order({
                    command: tool.command,
                    target: target.id,
                    ...(cork && { with: cork.id }),
                });
        });
        shelf.append(key);
        return key;
    });
    /** Shows the buttons that work at this step. */
    function arrange() {
        tools.forEach((tool, i) => {
            keys[i].hidden = !has(tool.command);
            if (tool.tap)
                keys[i].setAttribute('aria-pressed', String(chosen === tool));
        });
        shelf.hidden = !tools.some(({ command }) => has(command));
    }

    function open(to: number) {
        step = to;
        const steps = lesson.steps.length;
        buttons.forEach((button, i) => {
            button.setAttribute('aria-expanded', String(i === to));
            const built = i < steps ? i <= to : i === to;
            button.closest('li')?.classList.toggle('in', built);
        });
        chosen = undefined;
        // Who asked for less motion presses Play.
        stopped = calm.matches;
        touchedAt = Number.NEGATIVE_INFINITY;
        arrange();
        paint();
        begin();
    }
    buttons.forEach((button, i) => {
        button.addEventListener('click', () => {
            // The step above closes, so hold what was tapped where it was.
            const { top } = button.getBoundingClientRect();
            open(i);
            scrollBy({
                top: button.getBoundingClientRect().top - top,
                behavior: 'instant',
            });
        });
    });
    arrange();
    paint();
    begin();
}
