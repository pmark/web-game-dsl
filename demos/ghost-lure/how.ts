/** How to play, without words: the child leads a ghost over a trap, again and again. */
import {
    DOTS,
    drawCapture,
    drawGhost,
    drawKid,
    drawLight,
    drawReadyTrap,
} from './art';
import { PARTS, poseAt } from './capture';

const WIDE = 15;
const TALL = 5.4;
const TRAP = { x: 8.6, y: 2.9 };
const REACH = 2;
/** How fast both walk, in units per second, and how far the ghost stays behind. */
const PACE = 3;
const BEHIND = 4.2;
/** When the ghost reaches the trap, in seconds. */
const CAUGHT = (TRAP.x - REACH - 1 + BEHIND) / PACE;
const ROUND = CAUGHT + PARTS.wink + 0.7;

export function showHow(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE * DOTS;
    canvas.height = Math.round(TALL * DOTS);
    canvas.style.cssText =
        'display:block;width:100%;margin-top:.6em;border-radius:12px;background:#1b3a58';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
        'aria-label',
        'A child with a lantern leads a ghost over a trap, and the trap pulls it in',
    );
    const g = canvas.getContext('2d') as CanvasRenderingContext2D;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started = performance.now();
    let seen = false;
    function frame(now: number) {
        // Once its menu is hidden it must stop, or it slows the game down.
        if (canvas.getClientRects().length) seen = true;
        else if (seen) return;
        if (!still) requestAnimationFrame(frame);
        // The one picture that says the most has the trap pulling at the ghost.
        const time = still
            ? CAUGHT + PARTS.grab
            : Math.max(0, now - started) / 1000;
        const t = time % ROUND;
        const y = 2.9;
        const x = Math.min(PACE * t, WIDE - 2.2);
        const caught = t - CAUGHT;
        const at = (px: number, draw: () => void) => {
            g.save();
            g.translate(px, y);
            draw();
            g.restore();
        };
        g.setTransform(DOTS, 0, 0, DOTS, 0, 0);
        g.clearRect(0, 0, WIDE, TALL);
        at(x, () => drawLight(g, time));
        const pose =
            caught >= 0
                ? poseAt(
                      { ghost: { x: TRAP.x - REACH - 1, y }, trap: TRAP },
                      caught,
                  )
                : undefined;
        if (caught < 0) at(TRAP.x, () => drawReadyTrap(g, REACH, time));
        at(x, () =>
            drawKid(g, {
                time,
                facing: 1,
                walked: x,
                moving: x < WIDE - 2.2,
                quick: false,
                mood: caught > PARTS.slam ? 'cheer' : 'play',
            }),
        );
        if (caught < 0)
            at(x - BEHIND, () =>
                drawGhost(g, {
                    id: 0,
                    time,
                    eyes: { x: 1, y: 0 },
                    mood: 'eager',
                }),
            );
        if (pose) drawCapture(g, TRAP, 0, time, pose);
    }
    requestAnimationFrame(frame);
    return canvas;
}
