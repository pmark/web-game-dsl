import {
    BoxGeometry,
    type BufferGeometry,
    Color,
    CylinderGeometry,
    DirectionalLight,
    DodecahedronGeometry,
    Fog,
    HemisphereLight,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    OctahedronGeometry,
    PerspectiveCamera,
    PlaneGeometry,
    PointLight,
    Quaternion,
    Scene,
    Texture,
    Vector3,
    WebGLRenderer,
} from 'three';
import {
    type CameraOptions,
    type CameraView,
    createCamera,
    createMatcher,
} from './camera.js';
import { createPace } from './pace.js';
import type { Backdrop, Frame } from './play.js';
import type { GameSpec, Selector } from './spec.js';

/**
 * Many copies of one shape, scattered the same way every time.
 * @ideas pillars; asteroids; ruins; rising embers or bubbles; floating islands
 * @example { shape: 'rock', count: 60, color: '#444a66', size: [1, 4], depth: [6, 20], where: 'anywhere' }
 */
export type Scenery = Readonly<{
    /**
     * `box` is square, `pillar` a tapered column, `rock` a rough ball and
     * `crystal` a pointed gem.
     */
    shape: 'box' | 'pillar' | 'rock' | 'crystal';
    /** How many copies. Hundreds are fine, because they draw as one. */
    count: number;
    /** A CSS color. Copies vary a little in brightness. */
    color: string;
    /** Smallest and largest width, in arena units. */
    size: readonly [number, number];
    /** Its height for each unit of width. Defaults to 1. */
    tall?: number;
    /**
     * How far below the arena the top is, from and to. Below 0 it stands
     * higher than the arena, which only suits `around`.
     */
    depth: readonly [number, number];
    /** `around` the arena, or `anywhere`, which includes under it. */
    where: 'around' | 'anywhere';
    /** Shines by itself instead of being lit. */
    glows?: boolean;
    /** Rises this many units per second and starts again from the bottom. */
    rise?: number;
}>;

/**
 * The floor that the game is played on. Leave it out for an open sky or space.
 * @ideas stone floors; platforms over a drop; gratings to see through
 * @example { color: '#5b4d66', grates: 0.2 }
 */
export type Ground = Readonly<{
    /** A CSS color. Tiles vary a little in brightness. */
    color: string;
    /** Width of one tile in arena units. Defaults to 2. */
    tile?: number;
    /** The share of the floor that is see-through grating, from 0 to 1. */
    grates?: number;
}>;

/**
 * Entities that light up the scene around them.
 * @ideas torchlight; burning creatures; glowing shots; magic items
 * @example { from: 'hot', color: '#ff8430', reach: 8 }
 */
export type Glow = Readonly<{
    /** A kind or a tag, such as one that a burning status grants. */
    from: Selector;
    /** A CSS color for the light. */
    color: string;
    /** How far the light goes, in arena units. */
    reach: number;
}>;

/**
 * A 3D world, as plain data.
 * @ideas 3D backgrounds; lava caves; space; sky; deep sea
 * @example { haze: '#0b1030', light: '#cdd8ff', scenery: [{ shape: 'rock', count: 60, color: '#444a66', size: [1, 4], depth: [6, 20], where: 'anywhere' }] }
 */
export type Look = Readonly<{
    /** The color that everything fades to with distance. */
    haze: string;
    /** The color of the light from above. */
    light: string;
    /** The floor. Omit it for an open sky or space. */
    ground?: Ground;
    /**
     * A glowing surface far below, such as lava or a sea, with its `color`
     * and its `depth` below the arena.
     */
    bottom?: Readonly<{ color: string; depth: number }>;
    /** What stands around and under the arena. */
    scenery?: readonly Scenery[];
    /** Which entities light it up. */
    glows?: readonly Glow[];
}>;

/**
 * What a page tells `createBackdrop`.
 * @plain
 */
export type BackdropOptions = Readonly<{
    /** The scene to show. */
    look: Look;
    /** Changes to the automatic camera, which needs none. */
    camera?: CameraOptions;
    /**
     * Adds your own ThreeJS objects to the scene. The middle of the arena is
     * 0, 0, 0, one unit is an arena unit, y points up the screen and z points
     * at the viewer. Return a function to animate them in every frame. Move
     * them by `frame.seconds`, which stays 0 for reduced motion.
     */
    build?: (
        scene: Scene,
        arena: GameSpec['arena'],
        // biome-ignore lint/suspicious/noConfusingVoidType: nothing to animate
    ) => ((frame: Frame, view: CameraView) => void) | void;
    /** Runs when the backdrop appears, and when it gives up and hides. */
    shown?: (visible: boolean) => void;
    /** Draws even without a graphics processor, for screenshots and tests. */
    force?: boolean;
}>;

/** Sharpness to try, in pixels per CSS pixel. 0 hides the backdrop. */
const SHARPNESS = [1.5, 1, 0.7, 0] as const;
/** Lights are costly in every pixel, so the scene has a fixed few. */
const LIGHTS = 4;
/**
 * How far past the arena scenery goes, in arena units. Deeper scenery goes
 * farther, because more of it is in view.
 */
const MARGIN = 20;
/** The floor's top sits just under the entities. */
const FLOOR = -0.05;

/** The same numbers in every run, so a scene never changes between visits. */
function numbers(seed: number) {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let value = Math.imul(state ^ (state >>> 15), 1 | state);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

/** Each is one unit wide and tall, with its height along z. */
const SHAPES: Readonly<Record<Scenery['shape'], () => BufferGeometry>> = {
    box: () => new BoxGeometry(1, 1, 1),
    pillar: () => new CylinderGeometry(0.4, 0.5, 1, 7).rotateX(Math.PI / 2),
    rock: () => new DodecahedronGeometry(0.5),
    crystal: () => new OctahedronGeometry(0.5),
};

/** One box in `boxes`: its middle, its size and how it is turned. */
type Box = Readonly<{
    at: Vector3;
    size: Vector3;
    turn: Quaternion;
    shade: number;
}>;

const UP = new Vector3(0, 0, 1);

function instances(
    geometry: BufferGeometry,
    boxes: readonly Box[],
    color: string,
    glows = false,
) {
    const material = glows
        ? new MeshBasicMaterial()
        : new MeshLambertMaterial({ flatShading: true });
    const mesh = new InstancedMesh(geometry, material, boxes.length);
    // They surround the camera, so testing whether they are in view is waste.
    mesh.frustumCulled = false;
    const matrix = new Matrix4();
    boxes.forEach(({ at, size, turn, shade }, i) => {
        mesh.setMatrixAt(i, matrix.compose(at, turn, size));
        mesh.setColorAt(i, new Color(color).multiplyScalar(shade));
    });
    return mesh;
}

/** Stone tiles, and gratings in blocks of two by two. */
function addGround(scene: Scene, ground: Ground, arena: GameSpec['arena']) {
    const random = numbers(7);
    const columns = Math.max(1, Math.round(arena.width / (ground.tile ?? 2)));
    const rows = Math.max(1, Math.round(arena.height / (ground.tile ?? 2)));
    const wide = arena.width / columns;
    const high = arena.height / rows;
    const open = new Map<string, boolean>();
    const tiles: Box[] = [];
    const bars: Box[] = [];
    const flat = new Quaternion();
    for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
            const x = (column + 0.5) * wide - arena.width / 2;
            const y = (row + 0.5) * high - arena.height / 2;
            const block = `${column >> 1}:${row >> 1}`;
            const isOpen = open.get(block) ?? random() < (ground.grates ?? 0);
            open.set(block, isOpen);
            const shade = 0.8 + random() * 0.4;
            if (!isOpen) {
                const lean = new Vector3(random() - 0.5, random() - 0.5, 0);
                tiles.push({
                    at: new Vector3(x, y, FLOOR - 0.5),
                    size: new Vector3(wide * 0.95, high * 0.95, 1),
                    turn: new Quaternion().setFromAxisAngle(
                        lean.normalize(),
                        random() * 0.05,
                    ),
                    shade,
                });
                continue;
            }
            for (let bar = 0; bar < 4; bar++)
                bars.push({
                    at: new Vector3(
                        x + ((bar + 0.5) / 4 - 0.5) * wide,
                        y,
                        FLOOR - 0.15,
                    ),
                    size: new Vector3(wide * 0.09, high, 0.3),
                    turn: flat,
                    shade: 0.75,
                });
            bars.push({
                at: new Vector3(x, y, FLOOR - 0.3),
                size: new Vector3(wide, high * 0.09, 0.3),
                turn: flat,
                shade: 0.75,
            });
        }
    const box = SHAPES.box();
    scene.add(instances(box, [...tiles, ...bars], ground.color));
}

/** Scatters copies, and returns what moves them if they rise. */
function addScenery(
    scene: Scene,
    scenery: Scenery,
    arena: GameSpec['arena'],
    seed: number,
) {
    const random = numbers(seed);
    const between = ([low, high]: readonly [number, number]) =>
        low + (high - low) * random();
    const { width, height } = arena;
    const boxes: Box[] = [];
    // Far apart, so that two layers never share a spot.
    let step = seed * 100000;
    for (let i = 0; i < scenery.count; i++) {
        const size = between(scenery.size);
        const tall = size * (scenery.tall ?? 1);
        const depth = between(scenery.depth);
        // Counting its size leaves room beside the arena for any copy.
        const margin = MARGIN + Math.max(0, depth) + size;
        const spot = () => {
            // This sequence fills the space evenly, where chance leaves holes.
            step++;
            return {
                x: (((step * 0.7548777) % 1) - 0.5) * (width + margin * 2),
                y: (((step * 0.5698403) % 1) - 0.5) * (height + margin * 2),
            };
        };
        const inside = ({ x, y }: { x: number; y: number }) =>
            Math.abs(x) < (width + size) / 2 + 0.3 &&
            Math.abs(y) < (height + size) / 2 + 0.3;
        let at = spot();
        while (scenery.where === 'around' && inside(at)) at = spot();
        boxes.push({
            at: new Vector3(at.x, at.y, -depth - tall / 2),
            size: new Vector3(size, size, tall),
            turn: new Quaternion().setFromAxisAngle(UP, random() * Math.PI),
            shade: 0.75 + random() * 0.5,
        });
    }
    const mesh = instances(
        SHAPES[scenery.shape](),
        boxes,
        scenery.color,
        scenery.glows,
    );
    scene.add(mesh);
    const { rise } = scenery;
    if (!rise) return undefined;
    const top = -scenery.depth[0];
    const span = Math.max(0.01, scenery.depth[1] - scenery.depth[0]);
    const matrix = new Matrix4();
    const place = new Vector3();
    return (seconds: number) => {
        boxes.forEach(({ at, size, turn }, i) => {
            const half = size.z / 2;
            const fallen = (top - at.z - half - seconds * rise) % span;
            const below = fallen < 0 ? fallen + span : fallen;
            place.set(at.x, at.y, top - below - half);
            mesh.setMatrixAt(i, matrix.compose(place, turn, size));
        });
        mesh.instanceMatrix.needsUpdate = true;
    };
}

/** Lights that stay with their entity for as long as it glows. */
function addGlows(
    scene: Scene,
    glows: readonly Glow[],
    spec: GameSpec,
    still: boolean,
) {
    const { width, height } = spec.arena;
    const matches = createMatcher(spec);
    const lights = Array.from({ length: glows.length ? LIGHTS : 0 }, () => {
        const light = new PointLight('#000', 0, 1, 1);
        scene.add(light);
        return { light, id: -1, full: 0 };
    });
    const flicker = still ? 0 : 0.1;
    let started = false;
    return ({ entities, seconds, tick }: Frame) => {
        const waiting = new Map<number, Glow & { x: number; y: number }>();
        for (const entity of entities) {
            const glow = glows.find(({ from }) => matches(entity, from));
            if (glow) waiting.set(entity.id, { ...glow, ...entity.at });
        }
        // What glows from the start is lit from the start.
        const share = started ? 1 - Math.exp(-8 * seconds) : 1;
        for (const slot of lights) {
            const { light } = slot;
            const here = waiting.get(slot.id);
            waiting.delete(slot.id);
            if (here)
                light.position.set(
                    here.x - width / 2,
                    height / 2 - here.y,
                    1.6,
                );
            const goal = here
                ? slot.full *
                  (1 - flicker + flicker * Math.sin(tick * 1.3 + slot.id))
                : 0;
            light.intensity += (goal - light.intensity) * share;
            if (!here && light.intensity <= slot.full * 0.05) slot.id = -1;
        }
        for (const slot of lights) {
            const next = waiting.entries().next().value;
            if (!next) break;
            if (slot.id !== -1) continue;
            const [id, { color, reach, x, y }] = next;
            waiting.delete(id);
            slot.id = id;
            slot.full = reach * 2.5;
            slot.light.color.set(color);
            slot.light.distance = reach;
            slot.light.intensity = started ? 0 : slot.full;
            slot.light.position.set(x - width / 2, height / 2 - y, 1.6);
        }
        started = true;
    };
}

/**
 * A look's scene, ready to draw.
 * @plain
 */
export type World = Readonly<{
    /** The ThreeJS scene, for a renderer to draw. */
    scene: Scene;
    /** Moves lights and rising scenery on by one frame. */
    frame: (frame: Frame, view: CameraView) => void;
    /** Frees the graphics memory. */
    dispose: () => void;
}>;

/**
 * Builds a look's scene without drawing it. Returns the scene and a function
 * that moves it on by one frame. `createBackdrop` does this for you.
 */
export function createWorld(
    spec: GameSpec,
    { look, build, camera }: BackdropOptions,
): World {
    const scene = new Scene();
    const { arena } = spec;
    const long = Math.max(arena.width, arena.height);
    const deepest = Math.max(
        long,
        look.bottom?.depth ?? 0,
        ...(look.scenery ?? []).map(({ depth }) => depth[1]),
    );
    scene.background = new Color(look.haze);
    const high = camera?.height ?? long;
    scene.fog = new Fog(look.haze, high * 0.8, high + deepest * 1.6);
    scene.add(new HemisphereLight(look.light, look.haze, 1.1));
    const sun = new DirectionalLight(look.light, 1.8);
    sun.position.set(-0.6, 0.8, 1);
    scene.add(sun);
    if (look.ground) addGround(scene, look.ground, arena);
    if (look.bottom) {
        const side = (long + MARGIN * 2) * 3;
        const sheet = new Mesh(
            new PlaneGeometry(side, side),
            new MeshBasicMaterial({ color: look.bottom.color }),
        );
        sheet.position.z = -look.bottom.depth;
        scene.add(sheet);
    }
    const risers = (look.scenery ?? []).map((scenery, i) =>
        addScenery(scene, scenery, arena, 101 + i),
    );
    const shine = addGlows(
        scene,
        look.glows ?? [],
        spec,
        camera?.still ?? false,
    );
    const animate = build?.(scene, arena);
    let seconds = 0;
    return {
        scene,
        frame(frame: Frame, view: CameraView) {
            if (!camera?.still) seconds += frame.seconds;
            for (const rise of risers) rise?.(seconds);
            shine(frame);
            animate?.(camera?.still ? { ...frame, seconds: 0 } : frame, view);
        },
        dispose() {
            for (const sky of [scene.background, scene.environment])
                if (sky instanceof Texture) sky.dispose();
            scene.traverse((thing) => {
                // Lines, points and sprites that `build` added have these too.
                const { geometry, material } = thing as Partial<Mesh>;
                geometry?.dispose();
                for (const surface of [material ?? []].flat()) {
                    for (const value of Object.values(surface))
                        if (value instanceof Texture) value.dispose();
                    surface.dispose();
                }
                if (thing instanceof InstancedMesh) thing.dispose();
            });
        },
    };
}

/**
 * Where the arena is on the backdrop, in CSS pixels.
 * @plain
 */
export type Placement = Readonly<{
    /** The backdrop's own width. */
    width: number;
    /** The backdrop's own height. */
    height: number;
    /** From the backdrop's left edge to the arena's. */
    left: number;
    /** From the backdrop's top edge to the arena's. */
    top: number;
    /** How wide the arena is drawn. */
    arenaWidth: number;
}>;

/**
 * Aims `camera` so that the arena stays exactly behind the game wherever the
 * camera goes. Things above and below the arena shift instead, as if the page
 * were a window. A camera that turned would slide the floor from under the
 * entities.
 */
export function aimCamera(
    camera: PerspectiveCamera,
    arena: GameSpec['arena'],
    view: CameraView,
    placement: Placement,
) {
    const x = view.x - arena.width / 2;
    const y = arena.height / 2 - view.y;
    const unit = placement.arenaWidth / arena.width;
    const left = -placement.left / unit - arena.width / 2;
    const top = placement.top / unit + arena.height / 2;
    const near = view.height * 0.1;
    const share = near / view.height;
    camera.position.set(x, y, view.height);
    camera.near = near;
    camera.far = view.height * 12;
    camera.projectionMatrix.makePerspective(
        (left - x) * share,
        (left + placement.width / unit - x) * share,
        (top - y) * share,
        (top - placement.height / unit - y) * share,
        near,
        camera.far,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
}

/** Some browsers draw without a graphics processor and don't call it slow. */
function isSoftware(context: WebGL2RenderingContext) {
    const names = context.getExtension('WEBGL_debug_renderer_info');
    const name = names
        ? context.getParameter(names.UNMASKED_RENDERER_WEBGL)
        : context.getParameter(context.RENDERER);
    return /swiftshader|llvmpipe|basic render/i.test(String(name));
}

/**
 * A ThreeJS scene behind a game, with a camera that directs itself. Pass it to
 * `play` as `backdrop`. `canvas` starts with the `hidden` attribute, and its
 * CSS sets where it is and how big. Returns undefined, and leaves the canvas
 * hidden, on a device without a graphics processor. If the game can't keep up
 * it lowers its own sharpness, then hides. Import this file with `import()`,
 * so that the game starts before ThreeJS has loaded.
 */
export function createBackdrop(
    canvas: HTMLCanvasElement,
    options: BackdropOptions,
): Backdrop | undefined {
    const context = canvas.getContext('webgl2', {
        alpha: false,
        antialias: true,
        failIfMajorPerformanceCaveat: !options.force,
    });
    if (!context || (!options.force && isSoftware(context))) return undefined;
    const renderer = new WebGLRenderer({ canvas, context });
    const camera = new PerspectiveCamera();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const settings: BackdropOptions = {
        ...options,
        camera: { ...options.camera, still: calm || options.camera?.still },
    };
    const director = createCamera(settings.camera);
    let world: World | undefined;
    /** The last run's scene, kept until the next one has used its shaders. */
    let old: World | undefined;
    let wake = () => {};
    let arena: GameSpec['arena'] = { width: 1, height: 1 };
    let game: HTMLCanvasElement | undefined;
    let placement: Placement | undefined;
    let sharpness: number = SHARPNESS[0];
    let lost = false;
    let gone = false;

    function show(visible: boolean) {
        if (canvas.hidden !== visible) return;
        canvas.hidden = !visible;
        options.shown?.(visible);
        if (visible) measure();
    }

    /** Reading sizes is slow, so this runs once per tick and not per frame. */
    function measure() {
        if (!game || canvas.hidden) return;
        const own = canvas.getBoundingClientRect();
        const box = game.getBoundingClientRect();
        const { width, height } = own;
        if (width !== placement?.width || height !== placement.height)
            renderer.setSize(width, height, false);
        placement = {
            width,
            height,
            left: box.left - own.left,
            top: box.top - own.top,
            arenaWidth: box.width,
        };
    }

    const pace = createPace(SHARPNESS, (next) => {
        sharpness = next;
        show(next > 0);
        if (next > 0) renderer.setPixelRatio(ratio());
    });
    const ratio = () => Math.min(devicePixelRatio || 1, sharpness);
    renderer.setPixelRatio(ratio());

    canvas.addEventListener('webglcontextlost', () => {
        lost = true;
        show(false);
    });
    canvas.addEventListener('webglcontextrestored', () => {
        lost = false;
        wake();
    });
    // A drawing measures again when nothing is playing.
    const moved = () => {
        measure();
        wake();
    };
    const sizes = new ResizeObserver(moved);
    addEventListener('resize', moved);

    return {
        load(spec, over, redraw) {
            wake = redraw;
            if (game !== over) {
                sizes.disconnect();
                sizes.observe(canvas);
                sizes.observe(over);
            }
            game = over;
            arena = spec.arena;
            director.load(spec);
            const next = createWorld(spec, settings);
            old?.dispose();
            old = world;
            world = next;
            measure();
        },
        ticked(before, after) {
            director.ticked(before, after);
            measure();
        },
        draw(frame, playing) {
            if (!world || lost || gone) return false;
            if (playing && !options.force) pace(frame.seconds);
            if (sharpness === 0) return false;
            // `play` is still sizing its canvas, so appear in the next frame.
            if (canvas.hidden && frame.seconds === 0) return true;
            show(true);
            if (!playing) measure();
            const view = director.move(frame);
            if (!placement?.width || !placement.arenaWidth) return false;
            world.frame(frame, view);
            aimCamera(camera, arena, view, placement);
            renderer.render(world.scene, camera);
            old?.dispose();
            old = undefined;
            return view.moving;
        },
        hide() {
            gone = true;
            show(false);
            sizes.disconnect();
            removeEventListener('resize', moved);
            old?.dispose();
            world?.dispose();
            renderer.dispose();
        },
    };
}
