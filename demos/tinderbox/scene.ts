/**
 * Draws a room of Tinderbox's creatures, fire and equipment. The five-room
 * game uses it too, with a few pictures of its own.
 */
import type { Frame } from '../../src/gamespec/play.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { GameSpec, Point } from '../../src/gamespec/spec.js';
import { PICKUPS } from './game.js';
import { type Paint, paintFloor, paintSprites } from './sprites.js';

type Entity = GameSnapshot['entities'][number];

/** Drawn in this order, so puddles stay under feet and the hero on top. */
const GROUND = ['oil', 'brazier', 'barrel', 'toll', ...PICKUPS];
const ABOVE = [
    'beetle',
    'slime',
    'slimelet',
    'moth',
    'bolt',
    'fox',
    'hero',
    'bite',
    'spit',
    'iceball',
    'fireball',
    'blast',
];

/** Pictures for kinds that Tinderbox doesn't have, on the ground or above it. */
export type Extras = Readonly<{
    ground: Readonly<Record<string, Paint>>;
    above: Readonly<Record<string, Paint>>;
    /** Kinds that lie flat as oil does, with flames in the middle and no health bar. */
    puddles?: readonly string[];
}>;

const healthsOf = ({ kinds }: GameSpec) =>
    new Map(kinds.map(({ id, health }) => [id, health]));

/** `spec` must have every kind that will ever be drawn, at its size. */
export function createScene(
    canvas: HTMLCanvasElement,
    /** The floor never moves, so it has its own canvas and is painted once. */
    floor: HTMLCanvasElement,
    spec: GameSpec,
    extras: Extras = { ground: {}, above: {} },
) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas context');
    const g: CanvasRenderingContext2D = context;
    const radii = new Map(spec.kinds.map(({ id, radius }) => [id, radius]));
    const puddles = new Set(['oil', ...(extras.puddles ?? [])]);
    let healths = healthsOf(spec);
    const GROUND_LAYERS = [...Object.keys(extras.ground), ...GROUND];
    const ABOVE_LAYERS = [...Object.keys(extras.above), ...ABOVE];
    let unit = 1;
    let bare = false;
    let sprites = new Map<string, HTMLCanvasElement>();
    const sizes = new Map<string, HTMLCanvasElement>();
    /** When each entity was last hurt, for its flash. */
    let hurt = new Map<number, number>();

    function resize(size: number) {
        unit = size;
        sprites = paintSprites(radii, unit, {
            ...extras.ground,
            ...extras.above,
        });
        sizes.clear();
        layFloor();
    }

    function layFloor() {
        const { width, height } = spec.arena;
        const pool = spec.spawns.find(({ kind }) => kind === 'pool');
        paintFloor(
            floor,
            width * unit,
            height * unit,
            unit,
            pool && { ...pool.at, radius: radii.get('pool') ?? 1 },
            bare,
        );
    }

    /** Hides or shows the painted flagstones, for a floor from elsewhere. */
    function setBare(next: boolean) {
        bare = next;
        layFloor();
    }

    function ticked(before: GameSnapshot, after: GameSnapshot) {
        const old = new Map(before.entities.map((e) => [e.id, e.health]));
        for (const { id, health } of after.entities)
            if ((health ?? 0) < (old.get(id) ?? 0)) hurt.set(id, after.tick);
    }

    /** For a new run, whose kinds may have other healths than `spec`. */
    function begin(next: GameSpec) {
        hurt = new Map();
        healths = healthsOf(next);
    }

    /**
     * A picture at another size. Resizing in every frame is slow, so sizes are
     * rounded to a few steps and each one is kept.
     */
    function resized(name: string, scaleX: number, scaleY: number) {
        const x = Math.round(scaleX * 16);
        const y = Math.round(scaleY * 16);
        const key = `${name}:${x}:${y}`;
        const kept = sizes.get(key);
        if (kept) return kept;
        const sprite = sprites.get(name);
        if (!sprite) return undefined;
        const copy = document.createElement('canvas');
        copy.width = Math.max(1, Math.round((sprite.width * x) / 16));
        copy.height = Math.max(1, Math.round((sprite.height * y) / 16));
        copy.getContext('2d')?.drawImage(sprite, 0, 0, copy.width, copy.height);
        sizes.set(key, copy);
        return copy;
    }

    function stamp(name: string, at: Point, scaleX = 1, scaleY = scaleX) {
        const sprite =
            scaleX === 1 && scaleY === 1
                ? sprites.get(name)
                : resized(name, scaleX, scaleY);
        if (!sprite) return;
        g.drawImage(
            sprite,
            Math.round(at.x * unit - sprite.width / 2),
            Math.round(at.y * unit - sprite.height / 2),
        );
    }

    /** Flickers by brightness, because resizing a picture this big is slow. */
    function glow(name: 'glow' | 'smallGlow', at: Point, brightness: number) {
        g.globalAlpha = brightness;
        stamp(name, at);
    }

    function drawEntity(entity: Entity, tick: number, bolt: string) {
        const { id, kind, at, radius, health } = entity;
        const is = (status: string) => entity.statuses?.includes(status);
        if (kind === 'bolt') return stamp(bolt, at);
        const flash = tick - (hurt.get(id) ?? Number.NEGATIVE_INFINITY) < 2;
        if (kind === 'moth')
            stamp(kind, at, 0.75 + 0.25 * Math.sin(tick * 2 + id), 1);
        else if (flash) stamp(kind, at, 1.15, 0.87);
        else stamp(kind, at);

        if (is('rapid') || is('spitting') || is('scared'))
            stamp(is('scared') ? 'scared' : 'armed', {
                x: at.x + radius,
                y: at.y - radius,
            });
        if (is('oily')) stamp('slick', at, radius);
        if (is('chilled')) stamp('frost', at, radius * 1.05);
        if (is('burning') || kind === 'brazier' || kind === 'fireball') {
            const flicker = 1 + 0.12 * Math.sin(tick * 1.7 + id * 2);
            const size = kind === 'brazier' ? 1 : radius * 0.7;
            // Above a burning creature's face, so you can still tell what it is.
            const lift = kind === 'brazier' || puddles.has(kind) ? 0.3 : 0.95;
            stamp(
                'flame',
                { x: at.x, y: at.y - radius * lift },
                size * (2 - flicker),
                size * flicker,
            );
        }
        const full = healths.get(kind);
        if (kind === 'hero' || puddles.has(kind) || !health || !full) return;
        if (health === full) return;
        const x = (at.x - radius) * unit;
        const y = (at.y - radius - 0.55) * unit;
        g.fillStyle = '#1d1522';
        g.fillRect(x, y, radius * 2 * unit, 0.28 * unit);
        g.fillStyle = '#ffb648';
        g.fillRect(x, y, (radius * 2 * unit * health) / full, 0.28 * unit);
    }

    /** `bolt` names the picture for shots, which depends on the powers. */
    function draw({ entities, tick }: Frame, bolt = 'bolt') {
        g.clearRect(0, 0, canvas.width, canvas.height);
        const drawLayers = (layers: readonly string[]) => {
            for (const layer of layers)
                for (const entity of entities)
                    if (entity.kind === layer) drawEntity(entity, tick, bolt);
        };
        drawLayers(GROUND_LAYERS);
        g.globalCompositeOperation = 'lighter';
        for (const { id, kind, at, statuses } of entities)
            if (
                kind === 'brazier' ||
                kind === 'fireball' ||
                statuses?.includes('burning')
            )
                glow(
                    kind === 'brazier' ? 'glow' : 'smallGlow',
                    at,
                    0.85 + 0.15 * Math.sin(tick * 1.3 + id),
                );
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        drawLayers(ABOVE_LAYERS);
    }

    return { resize, setBare, ticked, begin, draw };
}
