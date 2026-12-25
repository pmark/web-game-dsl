import { game as definition } from '#game-definition';
import { type Phase, play } from '../src/gamespec/play';
import { createSounds } from '../src/gamespec/sound';
import {
    type SpriteTable,
    createSprites,
    drawAim,
} from '../src/gamespec/sprites';
import type { GameDefinition } from './definition';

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

function showStatus() {
    const { tick, counters, state, status: result } = run.snapshot();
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
