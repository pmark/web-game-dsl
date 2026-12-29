/**
 * What a catch looks like from start to end. The rules take the ghost and the trap
 * away in one tick, so this only says what to draw after that.
 */
import type { Departure } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';

export type Capture = Readonly<{
    /** The ghost's number, so that it keeps its face. */
    id: number;
    ghost: Point;
    trap: Point;
    /** When it was caught, in seconds. */
    since: number;
}>;

/** When each part ends, in seconds after the catch. */
export const PARTS = {
    /** The light grabs the ghost, which stares. */
    grab: 0.16,
    /** It is pulled around and down into the other dimension. */
    pull: 0.8,
    /** The doors slam. */
    slam: 0.92,
    /** It bangs on the inside and looks out of the window. */
    struggle: 1.5,
    /** The trap folds into a point. */
    fold: 1.78,
    /** The point winks and is gone. */
    wink: 2.1,
} as const;

/** How many times the ghost bangs on the inside. */
const BANGS = 3;
/** How far it swings out on its way in, in arena units. */
const SWING = 1.5;

export type CapturePose = Readonly<{
    /** Present until it is inside. */
    ghost?: Readonly<{
        at: Point;
        size: number;
        /** 0 for its own shape and 1 for a long thin one that points at the trap. */
        stretch: number;
        turn: number;
    }>;
    trap: Readonly<{
        /** 1 for open doors and 0 for shut ones. */
        doors: number;
        /** The ghost looks out of the window. */
        full: boolean;
        /** 0 when it stands still, and up to 1 to either side when the ghost bangs. */
        bang: number;
        /** 1 for its own size, down to 0. */
        size: number;
        turn: number;
    }>;
    /** How bright the beam is, from 0 to 1. */
    beam: number;
    /** How bright the flash of the slam is, from 0 to 1. */
    flash: number;
    /** How far the wink is, from 0 to 1. Present only while it winks. */
    wink?: number;
}>;

/** How far `t` is from one time to another, from 0 to 1. */
const part = (t: number, from: number, to: number) =>
    Math.min(1, Math.max(0, (t - from) / (to - from)));

/** Pairs each ghost that was caught in a tick with the nearest trap that was used up. */
export function catchesIn(
    left: readonly Departure[] | undefined,
    since: number,
): Capture[] {
    const traps = (left ?? []).filter(({ kind }) => kind === 'trap');
    const found: Capture[] = [];
    for (const ghost of left ?? []) {
        if (ghost.kind !== 'ghost' || !traps.length) continue;
        const far = ({ at }: Departure) =>
            Math.hypot(at.x - ghost.at.x, at.y - ghost.at.y);
        traps.sort((a, b) => far(a) - far(b));
        const [trap] = traps.splice(0, 1);
        found.push({ id: ghost.id, ghost: ghost.at, trap: trap.at, since });
    }
    return found;
}

/** What to draw `t` seconds after a catch, or nothing once it is over. */
export function poseAt(
    { ghost, trap }: Pick<Capture, 'ghost' | 'trap'>,
    t: number,
): CapturePose | undefined {
    if (t >= PARTS.wink) return undefined;
    const pulled = part(t, PARTS.grab, PARTS.pull) ** 2;
    const slammed = part(t, PARTS.pull, PARTS.slam);
    const struggle = part(t, PARTS.slam, PARTS.struggle);
    const folded = part(t, PARTS.struggle, PARTS.fold) ** 2;
    const dx = trap.x - ghost.x;
    const dy = trap.y - ghost.y;
    const away = Math.hypot(dx, dy) || 1;
    const swing = Math.sin(pulled * Math.PI) * SWING;
    const inside = struggle > 0 && struggle < 1;
    return {
        ghost:
            pulled < 1
                ? {
                      at: {
                          x: ghost.x + dx * pulled - (dy / away) * swing,
                          y: ghost.y + dy * pulled + (dx / away) * swing,
                      },
                      size: 1 - 0.85 * pulled,
                      stretch: Math.min(1, pulled * 2.5),
                      turn: Math.atan2(dy, dx),
                  }
                : undefined,
        trap: {
            doors: 1 - slammed ** 2,
            full: pulled === 1,
            bang: inside
                ? Math.sin(struggle * Math.PI * 2 * BANGS) *
                  (1 - struggle * 0.5)
                : 0,
            size: 1 - folded,
            turn: folded * Math.PI * 1.5,
        },
        beam: pulled < 1 ? part(t, 0, PARTS.grab) : 0,
        flash: slammed === 1 ? 1 - part(t, PARTS.slam, PARTS.slam + 0.25) : 0,
        wink: t >= PARTS.fold ? part(t, PARTS.fold, PARTS.wink) : undefined,
    };
}
