/** The one picture that Cinder Keep and Tinderbox don't have. */
import { extras as keepExtras } from '../cinder-keep/sprites.js';
import type { Extras } from '../tinderbox/scene.js';
import type { Paint } from '../tinderbox/sprites.js';

const INK = '#1d1522';

function disc(
    g: CanvasRenderingContext2D,
    radius: number,
    fill: string,
    y = 0,
) {
    g.beginPath();
    g.arc(0, y, radius, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
}

/** A broken column, seen from above and a little in front. */
const pillar: Paint = (g) => {
    disc(g, 1.02, INK, 0.1);
    disc(g, 0.94, '#5f566c', 0.08);
    disc(g, 0.86, INK, -0.1);
    disc(g, 0.79, '#b3a9bf', -0.1);
    disc(g, 0.55, '#9c92aa', -0.1);
    g.strokeStyle = '#6f657d';
    g.lineWidth = 0.09;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-0.5, -0.42);
    g.lineTo(-0.12, -0.16);
    g.lineTo(-0.2, 0.18);
    g.moveTo(-0.12, -0.16);
    g.lineTo(0.34, -0.3);
    g.stroke();
};

export const extras: Extras = {
    ground: { ...keepExtras.ground, pillar },
    above: keepExtras.above,
};
