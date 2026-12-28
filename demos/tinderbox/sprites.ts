/** Paints each picture once, so a frame only copies finished ones. */
export type Paint = (g: CanvasRenderingContext2D) => void;

const INK = '#1d1522';

function disc(
    g: CanvasRenderingContext2D,
    radius: number,
    fill: string,
    x = 0,
    y = 0,
) {
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
}

function outline(g: CanvasRenderingContext2D, width = 0.1, color = INK) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
}

function eyes(g: CanvasRenderingContext2D, y: number, apart: number, size = 1) {
    for (const side of [-1, 1]) {
        disc(g, 0.21 * size, '#fff', side * apart, y);
        disc(g, 0.11 * size, INK, side * apart, y + 0.04);
    }
}

/** A closed wobbly shape with `bumps` lobes, each `depth` deep. */
function blob(
    g: CanvasRenderingContext2D,
    bumps: number,
    depth: number,
    fill: string,
    turn = 0,
) {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
        const angle = (i / 72) * Math.PI * 2;
        const r = 1 - depth + depth * Math.cos(angle * bumps + turn);
        g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
}

const slime: Paint = (g) => {
    blob(g, 5, 0.07, '#7ac74f');
    outline(g, 0.12);
    disc(g, 0.16, '#b9ec94', -0.42, -0.5);
    eyes(g, -0.08, 0.32, 1.2);
    g.beginPath();
    g.arc(0, 0.32, 0.2, 0.1 * Math.PI, 0.9 * Math.PI);
    outline(g, 0.09);
};

function flame(g: CanvasRenderingContext2D, scale: number, fill: string) {
    g.beginPath();
    g.moveTo(0, -1.15 * scale);
    g.bezierCurveTo(
        0.2 * scale,
        -0.5 * scale,
        0.75 * scale,
        -0.2 * scale,
        0.55 * scale,
        0.35 * scale,
    );
    g.bezierCurveTo(
        0.4 * scale,
        0.75 * scale,
        -0.4 * scale,
        0.75 * scale,
        -0.55 * scale,
        0.35 * scale,
    );
    g.bezierCurveTo(
        -0.7 * scale,
        -0.1 * scale,
        -0.2 * scale,
        -0.4 * scale,
        0,
        -1.15 * scale,
    );
    g.fillStyle = fill;
    g.fill();
}

function coin(g: CanvasRenderingContext2D, rim: string) {
    disc(g, 1, '#fffaf0');
    outline(g, 0.14);
    g.beginPath();
    g.arc(0, 0, 0.84, 0, Math.PI * 2);
    outline(g, 0.14, rim);
}

function star(g: CanvasRenderingContext2D, size: number) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? size * 0.45 : size;
        g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    g.closePath();
    g.fillStyle = '#ffc21f';
    g.fill();
    outline(g, 0.12 * size);
}

function flake(
    g: CanvasRenderingContext2D,
    size: number,
    width: number,
    color: string,
) {
    for (let i = 0; i < 3; i++) {
        g.save();
        g.rotate((i * Math.PI) / 3);
        g.beginPath();
        g.moveTo(-size, 0);
        g.lineTo(size, 0);
        outline(g, width, color);
        g.restore();
    }
}

function glow(g: CanvasRenderingContext2D) {
    const light = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, 'rgba(255, 150, 50, 0.42)');
    light.addColorStop(1, 'rgba(255, 110, 30, 0)');
    g.fillStyle = light;
    g.fillRect(-1, -1, 2, 2);
}

/** Drawn at one arena unit of radius unless a kind's own radius is passed. */
/** Every picture, so another game can draw a kind of its own the same way. */
export const paints: Record<string, Paint> = {
    slime,
    slimelet: slime,
    hero(g) {
        // A lamplighter in a hooded cloak, seen from above.
        disc(g, 1, '#4f7cc4');
        outline(g, 0.13);
        disc(g, 0.66, '#f3cfa2', 0, 0.08);
        outline(g, 0.09);
        g.beginPath();
        g.arc(0, 0.02, 0.72, Math.PI, 0);
        g.closePath();
        g.fillStyle = '#35588f';
        g.fill();
        outline(g, 0.09);
        eyes(g, 0.2, 0.25, 0.85);
        disc(g, 0.27, '#ffcf5c', 0.86, 0.3);
        outline(g, 0.09);
    },
    fox(g) {
        // Tail, ears, head and muzzle.
        g.beginPath();
        g.ellipse(0.75, 0.55, 0.5, 0.26, -0.7, 0, Math.PI * 2);
        g.fillStyle = '#f08a3c';
        g.fill();
        outline(g, 0.1);
        disc(g, 0.17, '#fff3e0', 1.02, 0.3);
        for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(side * 0.2, -0.6);
            g.lineTo(side * 0.68, -1.12);
            g.lineTo(side * 0.8, -0.35);
            g.closePath();
            g.fillStyle = '#f08a3c';
            g.fill();
            outline(g, 0.1);
        }
        disc(g, 0.82, '#f08a3c');
        outline(g, 0.12);
        g.beginPath();
        g.ellipse(0, 0.36, 0.5, 0.36, 0, 0, Math.PI * 2);
        g.fillStyle = '#fff3e0';
        g.fill();
        eyes(g, -0.1, 0.32, 1.1);
        disc(g, 0.13, INK, 0, 0.3);
    },
    bite(g) {
        for (const turn of [-0.35, 0, 0.35]) {
            g.beginPath();
            g.moveTo(turn - 0.25, -0.7);
            g.quadraticCurveTo(turn + 0.3, 0, turn - 0.25, 0.7);
            outline(g, 0.15, '#fffbe6');
        }
    },
    fireball(g) {
        disc(g, 1, '#f0531d');
        disc(g, 0.7, '#ff9d2e');
        disc(g, 0.38, '#ffe58a');
    },
    iceball(g) {
        blob(g, 6, 0.09, '#8fd8ff');
        outline(g, 0.14, '#e8f9ff');
        disc(g, 0.5, '#c6eeff');
        disc(g, 0.18, '#ffffff', -0.35, -0.35);
    },
    // Pickups share a pale coin, so all four read as something to grab.
    flameCharm(g) {
        coin(g, '#ff9d2e');
        g.translate(0, 0.12);
        flame(g, 0.62, '#f0531d');
        g.translate(0, 0.12);
        flame(g, 0.34, '#ffd45e');
    },
    frostCharm(g) {
        coin(g, '#6cc4ee');
        flake(g, 0.55, 0.16, '#2f8fc4');
    },
    star(g) {
        coin(g, '#ffd23f');
        star(g, 0.66);
    },
    bell(g) {
        coin(g, '#c79bff');
        g.beginPath();
        g.moveTo(-0.5, 0.32);
        g.quadraticCurveTo(-0.32, 0.1, -0.32, -0.15);
        g.arc(0, -0.15, 0.32, Math.PI, 0);
        g.quadraticCurveTo(0.32, 0.1, 0.5, 0.32);
        g.closePath();
        g.fillStyle = '#ffcf5c';
        g.fill();
        outline(g, 0.1);
        disc(g, 0.12, INK, 0, 0.44);
    },
    spit(g) {
        disc(g, 1, INK);
        disc(g, 0.75, '#d6f23c');
        disc(g, 0.25, '#fbffd9', -0.25, -0.25);
    },
    toll(g) {
        for (const r of [1, 0.75, 0.5]) {
            g.beginPath();
            g.arc(0, 0, r, 0, Math.PI * 2);
            outline(g, 0.02, 'rgba(214, 180, 255, 0.8)');
        }
    },
    // Marks above whoever holds a power that nothing else shows.
    armed(g) {
        star(g, 1);
    },
    scared(g) {
        disc(g, 1, '#f4ecff');
        outline(g, 0.2);
        g.beginPath();
        g.moveTo(0, -0.55);
        g.lineTo(0, 0.12);
        outline(g, 0.28);
        disc(g, 0.17, INK, 0, 0.5);
    },
    moth(g) {
        for (const side of [-1, 1]) {
            g.save();
            g.scale(side, 1);
            g.beginPath();
            g.ellipse(0.62, -0.2, 0.62, 0.48, -0.5, 0, Math.PI * 2);
            g.fillStyle = '#cdb7dc';
            g.fill();
            outline(g, 0.1);
            disc(g, 0.18, '#7d5c94', 0.68, -0.25);
            g.beginPath();
            g.ellipse(0.45, 0.45, 0.4, 0.32, 0.5, 0, Math.PI * 2);
            g.fillStyle = '#b296c6';
            g.fill();
            outline(g, 0.1);
            g.restore();
        }
        g.beginPath();
        g.ellipse(0, 0.05, 0.24, 0.72, 0, 0, Math.PI * 2);
        g.fillStyle = '#6d5180';
        g.fill();
        outline(g, 0.1);
        eyes(g, -0.45, 0.2);
    },
    beetle(g) {
        disc(g, 0.42, '#40424f', 0, 0.72);
        outline(g, 0.1);
        disc(g, 0.9, '#5d7488');
        outline(g, 0.13);
        g.beginPath();
        g.moveTo(0, -0.88);
        g.lineTo(0, 0.6);
        outline(g, 0.09);
        for (const [x, y] of [
            [-0.42, -0.3],
            [0.42, -0.3],
            [-0.42, 0.25],
            [0.42, 0.25],
        ])
            disc(g, 0.15, '#93abc0', x, y);
        eyes(g, 0.78, 0.22, 0.9);
    },
    brazier(g) {
        disc(g, 1, '#5b4a42');
        outline(g, 0.14);
        disc(g, 0.72, '#2b1a14');
        for (const [x, y] of [
            [-0.3, 0.1],
            [0.28, 0.2],
            [0, -0.28],
        ])
            disc(g, 0.3, '#e8541f', x, y);
        disc(g, 0.25, '#ffb648', 0, 0.05);
    },
    barrel(g) {
        disc(g, 1, '#9a6233');
        outline(g, 0.14);
        disc(g, 0.74, '#b87a44');
        outline(g, 0.08, '#5e3818');
        for (const x of [-0.36, 0, 0.36]) {
            g.beginPath();
            g.moveTo(x, -0.62 + Math.abs(x) * 0.4);
            g.lineTo(x, 0.62 - Math.abs(x) * 0.4);
            outline(g, 0.07, '#5e3818');
        }
        disc(g, 0.17, INK, 0, 0.15);
    },
    oil(g) {
        blob(g, 5, 0.04, 'rgba(19, 12, 30, 0.82)', 1);
        g.save();
        g.scale(0.62, 0.5);
        g.translate(-0.25, -0.35);
        blob(g, 3, 0.05, 'rgba(140, 104, 196, 0.45)');
        g.scale(0.55, 0.5);
        blob(g, 3, 0.05, 'rgba(98, 190, 186, 0.45)');
        g.restore();
    },
    bolt(g) {
        disc(g, 1, 'rgba(255, 236, 170, 0.45)');
        disc(g, 0.6, '#fff6d8');
    },
    hotBolt(g) {
        disc(g, 1, 'rgba(255, 110, 40, 0.55)');
        disc(g, 0.6, '#ffd45e');
    },
    coldBolt(g) {
        disc(g, 1, 'rgba(120, 210, 255, 0.5)');
        disc(g, 0.6, '#eefaff');
    },
    blast(g) {
        blob(g, 9, 0.1, 'rgba(255, 120, 40, 0.75)');
        g.scale(0.7, 0.7);
        blob(g, 7, 0.12, 'rgba(255, 206, 92, 0.9)', 2);
        g.scale(0.5, 0.5);
        blob(g, 5, 0.12, '#fffbe6', 1);
    },
    flame(g) {
        g.translate(0, 0.2);
        flame(g, 1, '#f0531d');
        g.translate(0, 0.14);
        flame(g, 0.7, '#ff9d2e');
        g.translate(0, 0.12);
        flame(g, 0.4, '#ffe58a');
    },
    glow,
    // Most lights are small, because blending a big one costs the most time.
    smallGlow: glow,
    frost(g) {
        disc(g, 1, 'rgba(150, 220, 255, 0.4)');
        outline(g, 0.1, '#d9f4ff');
        flake(g, 0.7, 0.08, 'rgba(240, 252, 255, 0.85)');
    },
    slick(g) {
        g.beginPath();
        g.arc(0, 0, 0.92, 0, Math.PI * 2);
        outline(g, 0.16, 'rgba(96, 66, 150, 0.9)');
        for (const x of [-0.6, 0.1, 0.7])
            disc(g, 0.15, '#2b1a45', x, 0.75 - Math.abs(x) * 0.4);
    },
};

/** Pictures whose size on screen isn't the radius of a kind. */
const SIZES: Record<string, number> = {
    flame: 1,
    glow: 2.6,
    smallGlow: 1.7,
    frost: 1,
    slick: 1,
    armed: 0.42,
    scared: 0.36,
};

export function paintSprites(
    radii: ReadonlyMap<string, number>,
    unit: number,
    extras: Readonly<Record<string, Paint>> = {},
): Map<string, HTMLCanvasElement> {
    const sprites = new Map<string, HTMLCanvasElement>();
    for (const [name, paint] of Object.entries({ ...paints, ...extras })) {
        const radius =
            SIZES[name] ??
            radii.get(name.endsWith('Bolt') ? 'bolt' : name) ??
            1;
        // Outlines and flames stick out a little. Glows don't, so crop them.
        const margin = paint === glow ? 1 : 1.22;
        const half = Math.ceil(radius * unit * margin);
        const sprite = document.createElement('canvas');
        sprite.width = half * 2;
        sprite.height = half * 2;
        const g = sprite.getContext('2d');
        if (!g) continue;
        g.translate(half, half);
        g.scale(radius * unit, radius * unit);
        paint(g);
        sprites.set(name, sprite);
    }
    return sprites;
}

/** The room itself: flagstones, and the pool, which never moves. */
export function paintFloor(
    canvas: HTMLCanvasElement,
    width: number,
    height: number,
    unit: number,
    pool?: Readonly<{ x: number; y: number; radius: number }>,
    /** Leaves out the flagstones, for a game with a floor of its own. */
    bare = false,
) {
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.scale(unit, unit);
    if (!bare) paintStones(g, width, height);
    if (!pool) return;
    g.translate(pool.x, pool.y);
    g.scale(pool.radius, pool.radius);
    disc(g, 1.14, '#7d7186');
    outline(g, 0.05, '#2c2533');
    disc(g, 1, '#2f7fa6');
    disc(g, 0.8, '#3f9ac4');
    for (const [x, y, r] of [
        [-0.25, -0.2, 0.3],
        [0.3, 0.3, 0.2],
    ]) {
        g.beginPath();
        g.arc(x, y, r, 1.1 * Math.PI, 1.8 * Math.PI);
        outline(g, 0.06, '#bfe8f7');
    }
}

function paintStones(
    g: CanvasRenderingContext2D,
    width: number,
    height: number,
) {
    g.fillStyle = '#2c2533';
    g.fillRect(0, 0, width, height);
    const shades = ['#4a4052', '#51465a', '#463c4e', '#4d4356'];
    for (let row = 0; row < 13; row++) {
        const shift = row % 2 ? -1.5 : 0;
        for (let column = 0; column < 8; column++) {
            g.beginPath();
            g.roundRect(
                column * 3 + shift + 0.06,
                row * 2 + 0.06,
                2.88,
                1.88,
                0.18,
            );
            g.fillStyle = shades[(row * 5 + column * 3) % shades.length];
            g.fill();
        }
    }
}
