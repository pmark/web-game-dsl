import { game as definition } from '#game-definition';
import { type Phase, play } from '../src/gamespec/play';
import { createSounds } from '../src/gamespec/sound';
import {
    type SpriteTable,
    createSprites,
    drawAim,
} from '../src/gamespec/sprites';
import { createTally } from '../src/gamespec/tally';
import type { GameDefinition, Tool } from './definition';

const game: GameDefinition = definition;

function required<T>(value: T | null): T {
    if (value === null)
        throw new Error('Missing scaffold element or canvas context');
    return value;
}
const find = <T extends Element>(selector: string) =>
    required(document.querySelector<T>(selector));

const canvas = find<HTMLCanvasElement>('canvas');
const context = required(canvas.getContext('2d'));
const status = find<HTMLOutputElement>('output');
const start = find<HTMLButtonElement>('#start');
const mute = find<HTMLButtonElement>('#mute');
find('h1').textContent = game.title;
find('#instructions').textContent = game.instructions;
document.title = game.title;
const { width, height } = game.spec.arena;
canvas.style.aspectRatio = `${width} / ${height}`;
if (game.floor) canvas.style.background = game.floor;
document.body.style.setProperty('--shape', String(width / height));
const autoplay = new URLSearchParams(location.search).has('autoplay');
const newBot = () => (autoplay ? game.bot?.() : undefined);
let bot = newBot();

/** Discs in the game's colors, for a game without pictures. */
function discs(colors: Readonly<Record<string, string>> = {}): SpriteTable {
    const ids = game.spec.kinds.map(({ id }) => id);
    return {
        pictures: Object.fromEntries(
            ids.map((id) => [id, { circle: colors[id] ?? '#888' }]),
        ),
        kinds: Object.fromEntries(ids.map((id) => [id, id])),
    };
}
const sprites = createSprites(
    game.spec,
    game.sprites ?? discs(game.colors),
    () => run.wake(),
);
const sounds = game.sound && createSounds(game.spec, game.sound);

let phase: Phase = 'ready';

const tally = game.tally && createTally(find('#tally'), game.spec, game.tally);

const tools = game.tools ?? [];
document.body.classList.toggle('tooled', tools.length > 0);
/** What a tap does now. */
let chosen = tools.find(({ tap }) => tap?.stays);

/** The first thing that can take this tool's command now. */
const takerOf = ({ command }: Tool) =>
    run.snapshot().entities.find(({ id }) => run.can({ command, target: id }));

const buttons = tools.map((tool) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => {
        if (tool.tap) {
            chosen = chosen === tool && !tool.tap.stays ? undefined : tool;
        } else {
            const taker = phase === 'playing' ? takerOf(tool) : undefined;
            if (taker) run.order({ command: tool.command, target: taker.id });
        }
        showTools();
    });
    find('#tools').append(button);
    return button;
});

function showTools() {
    const { counters } = run.snapshot();
    tools.forEach((tool, i) => {
        const { label, counter, tap } = tool;
        const button = buttons[i];
        const text = counter ? `${label} (${counters[counter]})` : label;
        if (button.textContent !== text) button.textContent = text;
        if (tap) button.setAttribute('aria-pressed', String(chosen === tool));
        // It stays pressable, so choosing what to do next never has to wait.
        const ready = phase !== 'playing' || takerOf(tool) !== undefined;
        button.style.opacity = ready ? '1' : '0.5';
    });
}

function showStatus() {
    const { tick, counters, state, status: result } = run.snapshot();
    showTools();
    if (tally) {
        tally.show(run.snapshot());
        const words = { won: 'You won!', lost: 'You lost.', running: '' };
        status.textContent = phase === 'paused' ? 'Paused' : words[result];
        return;
    }
    const totals = Object.entries(counters).map(
        ([key, value]) => `${key}: ${value}`,
    );
    const now = phase === 'paused' ? phase : result;
    status.textContent = [`Tick ${tick}`, ...totals, state, now]
        .filter(Boolean)
        .join(' · ');
}

const run = play(game.spec, {
    canvas,
    ticksPerSecond: 12,
    player: game.spec.kinds.find(({ movement }) =>
        movement?.some(({ type }) => type === 'pointer'),
    )?.id,
    flick: game.flick,
    tap: () => chosen?.tap && { ...chosen.tap, command: chosen.command },
    tapped() {
        if (!chosen?.tap?.stays) chosen = undefined;
        showTools();
    },
    bot: (now) => bot?.(now, run.order, run.can),
    resize: sprites.resize,
    draw(frame) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        sprites.draw(context, frame);
        drawAim(context, frame);
    },
    ticked(before, after) {
        sprites.ticked(before, after);
        sounds?.ticked(before, after);
        showStatus();
    },
    changed(next) {
        // Leaving the page pauses, so the button has to bring the run back.
        phase = next;
        document.body.classList.toggle(
            'playing',
            phase === 'playing' || phase === 'paused',
        );
        if (phase === 'ready') {
            tally?.clear();
            bot = newBot(); // One that remembers things starts afresh.
        }
        if (phase === 'paused') start.textContent = 'Resume';
        else if (phase === 'playing') start.textContent = 'Restart';
        else if (phase === 'over') start.textContent = 'Play again';
        if (phase !== 'ready') showStatus();
    },
});
start.addEventListener('click', () => {
    if (phase === 'paused') run.togglePause();
    else run.start();
});
if (sounds) {
    const label = () => {
        mute.textContent = `Sound: ${sounds.muted() ? 'off' : 'on'}`;
    };
    mute.hidden = false;
    mute.addEventListener('click', () => {
        sounds.mute(!sounds.muted());
        label();
    });
    label();
}
showStatus();
if (bot) run.start();
