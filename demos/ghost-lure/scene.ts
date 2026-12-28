/** Draws a run: what the snapshot holds, and what only the eye needs, such as a catch. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import {
    DOTS,
    drawCapture,
    drawDecoy,
    drawGhost,
    drawKid,
    drawLight,
    drawMist,
    drawReadyTrap,
    paintYard,
    prepare,
} from './art';
import { type Capture, PARTS, catchesIn, poseAt } from './capture';
import {
    ARENA,
    DECOY_RANGE,
    LANTERN_LIFETIME,
    TRAP_RADIUS,
    YARD_ONE_GHOSTS,
    YARD_TWO_GHOSTS,
} from './game';
import type { RunController } from './run';

type Entity = GameSnapshot['entities'][number];

/** How long the fright lasts before the menu may come, in seconds. The menu waits a moment more. */
const FRIGHT = 0.4;
/** How many ticks ahead mist shows where a ghost will rise. */
const MIST_TICKS = 12;
/** A longer gap between two frames counts as this, so a hidden tab skips nothing. */
const MAX_GAP = 0.1;
/** Ghosts this close to the child, in arena units, open their mouths. */
const CLOSE = 5.5;
/** Ticks over which a decoy burns out. */
const FADE_TICKS = 8;

/** `ground` is a canvas under the one that `g` draws on. The grass goes there once, as copying it in every frame is slow. */
export function createScene(
    g: CanvasRenderingContext2D,
    ground: HTMLCanvasElement,
) {
    prepare(TRAP_RADIUS);
    const yards = [1, 2].map((yard) => paintYard(yard as 1 | 2, ARENA.width));
    let shown: HTMLCanvasElement | undefined;
    /** Lays the grass of the yard that is played, if it is not there yet. */
    function lay(yard: HTMLCanvasElement) {
        if (yard === shown) return;
        shown = yard;
        ground.getContext('2d')?.drawImage(yard, 0, 0);
    }
    /** Seconds of play that have been drawn. It stops while the game is paused. */
    let time = 0;
    let last = 0;
    let captures: Capture[] = [];
    let fright: Readonly<{ at: Point; since: number }> | undefined;
    let kidAt: Point | undefined;
    let facing = 1;
    let walked = 0;
    let moving = false;

    const at = ({ x, y }: Point, draw: () => void) => {
        g.save();
        g.translate(x, y);
        draw();
        g.restore();
    };

    /** Follows the child, to know which way it faces and how far it has walked. */
    function follow(to: Point) {
        const dx = kidAt ? to.x - kidAt.x : 0;
        const step = kidAt ? Math.hypot(dx, to.y - kidAt.y) : 0;
        moving = step > 0.002;
        walked += step;
        if (Math.abs(dx) > 0.01) facing = Math.sign(dx);
        kidAt = to;
    }

    function drawEverything(
        ctrl: RunController,
        snap: GameSnapshot,
        place: (entity: Entity) => Point,
    ) {
        const of = (kind: string) =>
            snap.entities.filter((entity) => entity.kind === kind);
        const kid = of('kid')[0];
        const won = ctrl.phase === 'choice' || ctrl.phase === 'won';
        if (kid) follow(place(kid));
        const heart = fright?.at ?? kidAt ?? { x: 0, y: 0 };
        const decoy = of('lantern')[0];
        const lit = Math.min(1, (LANTERN_LIFETIME - snap.tick) / FADE_TICKS);
        const poses = captures.flatMap((capture) => {
            const pose = poseAt(capture, time - capture.since);
            return pose ? [{ capture, pose }] : [];
        });

        for (const { at: middle } of of('trap'))
            at(middle, () => drawReadyTrap(g, TRAP_RADIUS, time));
        if (decoy) at(decoy.at, () => drawLight(g, time, lit));
        if (!fright) at(heart, () => drawLight(g, time));

        if (decoy) at(decoy.at, () => drawDecoy(g, lit));
        at(heart, () =>
            drawKid(g, {
                time,
                facing,
                walked,
                moving: moving && !won && !fright,
                quick: ctrl.upgrade === 'quick',
                mood: fright ? 'spooked' : won ? 'cheer' : 'play',
            }),
        );

        const pulled = decoy && lit > 0 ? decoy.at : undefined;
        for (const ghost of of('ghost')) {
            const from = place(ghost);
            const far = (to: Point) => Math.hypot(to.x - from.x, to.y - from.y);
            const goal = pulled && far(pulled) <= DECOY_RANGE ? pulled : heart;
            const away = far(goal) || 1;
            at(from, () =>
                drawGhost(g, {
                    id: ghost.id,
                    time,
                    eyes: {
                        x: (goal.x - from.x) / away,
                        y: (goal.y - from.y) / away,
                    },
                    mood: won ? 'caught' : away < CLOSE ? 'eager' : 'float',
                }),
            );
        }
        for (const { capture, pose } of poses)
            drawCapture(g, capture.trap, capture.id, time, pose);

        if (snap.status !== 'running') return;
        const coming =
            ctrl.upgrade === 'none' ? YARD_ONE_GHOSTS : YARD_TWO_GHOSTS;
        for (const [tick, x, y] of coming) {
            const wait = tick - snap.tick;
            if (wait > 0 && wait <= MIST_TICKS)
                at({ x, y }, () => drawMist(g, time, 1 - wait / MIST_TICKS));
        }
    }

    return {
        /** A new yard. */
        begin() {
            captures = [];
            fright = undefined;
            kidAt = undefined;
            facing = 1;
        },
        /** Call after each tick, to see what left the yard in it. */
        ticked({ snapshot }: RunController) {
            captures.push(...catchesIn(snapshot?.left, time));
            const kid = snapshot?.left?.find(({ kind }) => kind === 'kid');
            if (kid) fright = { at: kid.at, since: time };
        },
        /** The last catch or the fright has been seen. The wink fits in the moment before the menu. */
        settled: () =>
            captures.every(({ since }) => time - since >= PARTS.fold) &&
            (!fright || time - fright.since >= FRIGHT),
        /** A paused frame: no time passes. */
        wait(now: number) {
            last = now;
        },
        draw(
            ctrl: RunController,
            before: GameSnapshot | undefined,
            alpha: number,
            now: number,
        ) {
            time += Math.min(MAX_GAP, Math.max(0, (now - last) / 1000));
            last = now;
            const snap = ctrl.snapshot;
            lay(yards[ctrl.upgrade === 'none' ? 0 : 1]);
            g.setTransform(DOTS, 0, 0, DOTS, 0, 0);
            g.clearRect(0, 0, ARENA.width, ARENA.height);
            if (!snap) return;
            drawEverything(ctrl, snap, (entity) => {
                const old = before?.entities.find(({ id }) => id === entity.id);
                if (!old) return entity.at;
                return {
                    x: old.at.x + (entity.at.x - old.at.x) * alpha,
                    y: old.at.y + (entity.at.y - old.at.y) * alpha,
                };
            });
        },
    };
}
