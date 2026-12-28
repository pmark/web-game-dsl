/** Races against a run that is over: a bot's, or the player's own best. */
import { type GameSnapshot, createSimulation } from './simulation.js';
import type { GameSpec, Point } from './spec.js';
import type { Player } from './trials.js';

/**
 * Where one thing was on every tick of a run: x and y in hundredths of an arena
 * unit, from tick 0. It holds places and not input, so it still shows the same
 * run after the rules change.
 */
export type Ghost = readonly number[];

const PARTS = 100;

/** Ten minutes at 12 ticks a second. */
const MOST_TICKS = 7200;

/**
 * Notes where the first thing of a kind goes, for a ghost of the run being
 * played. Pass `ticked` on from `play`. Each new run starts a new ghost.
 */
export function createGhostRecorder(kind: string) {
    let places: number[] = [];
    function note({ entities }: GameSnapshot) {
        const at = entities.find((entity) => entity.kind === kind)?.at;
        // Something that is gone for now waits where it was last seen.
        if (at) places.push(Math.round(at.x * PARTS), Math.round(at.y * PARTS));
        else places.push(...places.slice(-2));
    }
    return {
        /** Notes one tick. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            if (before.tick === 0) {
                places = [];
                note(before);
            }
            note(after);
        },
        /** The run so far. */
        ghost: (): Ghost => [...places],
    };
}

/**
 * Lets a bot play one run without a screen and returns its ghost, or undefined
 * if it didn't win. Any bot that `playOut` or `play` takes will do.
 *
 * @ideas race a bot; a rival to chase; a pace car
 */
export function recordGhost(
    spec: GameSpec,
    /** The kind to follow, such as the hero's. */
    kind: string,
    player: Player,
    /** Where to stop a run that doesn't end. */
    most = MOST_TICKS,
): Ghost | undefined {
    const sim = createSimulation(spec);
    const recorder = createGhostRecorder(kind);
    let now = sim.snapshot();
    while (now.status === 'running' && now.tick < most) {
        const before = now;
        now = sim.step(player(now, sim.order, sim.can));
        recorder.ticked(before, now);
    }
    return now.status === 'won' ? recorder.ghost() : undefined;
}

/**
 * How many ticks a ghost takes. A `pace` of 0.5 is half as fast, which makes a
 * rival that is too good fair to race.
 */
export function ghostTicks(ghost: Ghost, pace = 1): number {
    return Math.ceil((ghost.length / 2 - 1) / pace);
}

/**
 * Where a ghost is at a time in ticks, such as a frame's `tick`, or undefined
 * once it has finished. Draw it see-through, before the sprites. It is only a
 * picture, so it can't touch anything or take what the player needs.
 *
 * @ideas ghost racing; time trial; race your own best time; speedrun; race a bot
 */
export function ghostAt(
    ghost: Ghost,
    tick: number,
    pace = 1,
): Point | undefined {
    const time = tick * pace;
    const last = ghost.length / 2 - 1;
    if (time >= last) return undefined;
    const from = Math.floor(time) * 2;
    const part = time - Math.floor(time);
    const along = (i: number) =>
        (ghost[i] + (ghost[i + 2] - ghost[i]) * part) / PARTS;
    return { x: along(from), y: along(from + 1) };
}

/** Something stored by an older game, or by hand, may not be a ghost. */
function parse(text: string | null): Ghost | undefined {
    if (!text) return undefined;
    const ghost: unknown = JSON.parse(text);
    const fine =
        Array.isArray(ghost) &&
        ghost.length >= 4 &&
        ghost.length % 2 === 0 &&
        ghost.every(Number.isFinite);
    return fine ? (ghost as Ghost) : undefined;
}

/**
 * Keeps the quickest ghost of each level on this device, under a name that no
 * other game uses. Change the name when the levels change, or an old ghost will
 * swim through new walls. Without a name, or where a page may not store
 * anything, ghosts last until the page closes.
 *
 * @ideas race your own best time; best time on each level; personal best
 */
export function createGhosts(name?: string) {
    const kept = new Map<number, Ghost | undefined>();
    const key = (level: number) => `gamespec-ghost-${name}-${level}`;
    /** The quickest run of a level so far. */
    function read(level: number): Ghost | undefined {
        if (kept.has(level)) return kept.get(level);
        let ghost: Ghost | undefined;
        try {
            if (name) ghost = parse(localStorage.getItem(key(level)));
        } catch {
            // Some embedded pages may not store anything.
        }
        kept.set(level, ghost);
        return ghost;
    }
    return {
        /** The quickest run of a level so far. */
        read,
        /** Keeps the ghost of a run that was won if it is the quickest, and returns whether it was. */
        offer(level: number, ghost: Ghost): boolean {
            const best = read(level);
            if (best && best.length <= ghost.length) return false;
            kept.set(level, ghost);
            try {
                if (name)
                    localStorage.setItem(key(level), JSON.stringify(ghost));
            } catch {
                // The page still has it.
            }
            return true;
        },
    };
}
