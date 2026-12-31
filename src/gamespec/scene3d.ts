/** Draws a whole game in 3D, from the same rules as a flat one. */
import {
    BufferAttribute,
    BufferGeometry,
    Color,
    DataTexture,
    DirectionalLight,
    DoubleSide,
    DynamicDrawUsage,
    Euler,
    Fog,
    FrontSide,
    HemisphereLight,
    InstancedMesh,
    type Material,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    MeshToonMaterial,
    PerspectiveCamera,
    PointLight,
    Quaternion,
    RedFormat,
    Scene,
    ShaderMaterial,
    UniformsLib,
    UniformsUtils,
    Vector2,
    Vector3,
    WebGLRenderer,
} from 'three';
import { type BurstTable, burstsFor, checkBursts } from './bursts.js';
import {
    type ChaseOptions,
    type ChaseView,
    type Scene3D,
    createChase,
} from './chase.js';
import { type FlightOptions, type Spot, createFlight } from './flight.js';
import { type Cluster, type Part, moldParts } from './models.js';
import { createPace } from './pace.js';
import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import { isSoftware } from './software.js';
import type { GameSpec, Point } from './spec.js';

/**
 * How a kind looks in 3D.
 *
 * @ideas 3D characters; ships; flying enemies; glowing shots; pickups that hover and spin
 * @example { parts: [{ shape: 'ball', color: '#ff8f8a', size: 1.6 }], hover: 1.2, shadow: 1.4 }
 */
export type Model = Readonly<{
    /** What it is built of, in arena units. */
    parts: readonly Part[];
    /** How high it floats above the ground or the water. */
    hover?: number;
    /** Faces the way it goes. Otherwise it always faces right in the arena. */
    heads?: true;
    /** Rocks on the waves by this many arena units. */
    bobs?: number;
    /** How wide the soft shadow under it is. It tells how high something flies. */
    shadow?: number;
    /** Lights up what is around the first one of its kind. Each costs a little in every pixel, so have one or two. */
    light?: Readonly<{
        /** A CSS color. */
        color: string;
        /** How far it shines, in arena units. */
        reach: number;
        /** How high the lamp is. */
        up: number;
    }>;
    /** Leaves foam behind it as it moves. */
    wake?: Readonly<{
        /** A CSS color. */
        color: string;
        /** How far behind the middle it starts. */
        back: number;
        /** How far to each side. */
        side: number;
    }>;
}>;

/**
 * The shape of the ground. Under 0 it is under water.
 *
 * @ideas canyons; islands; hills; craters; sea floor; race tracks
 * @example { height: ({ x }) => Math.sin(x / 5), color: (height) => (height > 0.5 ? '#6b8f5a' : '#e8c78a') }
 */
export type Land = Readonly<{
    /** How high it is at a place, in arena units. It only shows, so solid cliffs need a kind in the rules too. */
    height: (at: Point) => number;
    /** The color of a slope at that height and place. */
    color: (height: number, at: Point) => string;
    /** Arena units from one corner to the next. Smaller is finer, and slower. Defaults to 1. */
    step?: number;
    /** How far it goes on past the arena. Defaults to 24. */
    margin?: number;
}>;

/**
 * Water at the height of 0, with waves and foam along the shore. It needs `land`,
 * which says where the shore is.
 *
 * @ideas sea; river; lake; lava; swamp
 * @example { shallow: '#4fb3ac', deep: '#164a66', foam: '#eafff8' }
 */
export type Water = Readonly<{
    /** Its color at the shore. */
    shallow: string;
    /** Its color where the land is 2 or more under it. */
    deep: string;
    /** The color of foam and glints. */
    foam: string;
    /** The color of the haze for a camera that goes under it. With it, the water can be seen through, from both sides. */
    under?: string;
}>;

/**
 * Something that only stands there, in many places.
 *
 * @ideas trees; rocks; lighthouses; houses; reeds
 * @example { parts: [{ shape: 'cone', color: '#3f6b57', at: [0, 0, 1], size: [1, 1, 2] }], at: [{ x: 4, y: 9 }, { x: 7, y: 3, size: 1.4 }] }
 */
export type Prop = Readonly<{
    /** What it is built of. */
    parts: readonly Part[];
    /** Where it stands, on the land. */
    at: readonly Readonly<{
        /** Across the arena. */
        x: number;
        /** Down the arena. */
        y: number;
        /** How many times larger. Defaults to 1. */
        size?: number;
        /** Degrees that it is turned. */
        turn?: number;
        /** How high above the land it is, such as a cloud. Defaults to 0. */
        up?: number;
    }>[];
}>;

/**
 * The world of one level, in 3D.
 *
 * @ideas canyon at night; islands by day; hills; a world that differs from level to level
 * @example { haze: '#2b2450', light: '#ffd9b0', shade: '#6a5c9e' }
 */
export type Setting = Readonly<{
    /** The color that everything fades to far away. */
    haze: string;
    /** The color of the sun or the moon. */
    light: string;
    /** The color of what the sun doesn't reach. */
    shade: string;
    /** How large the world is, where the land and the props are. Defaults to the arena. A `flight` needs it. */
    size?: Readonly<{
        /** Across. */
        width: number;
        /** Down. */
        height: number;
    }>;
    /** The ground. */
    land?: Land;
    /** The water in it. */
    water?: Water;
    /** Everything has only a light and a dark side, with a hard edge between, and the land has brush strokes, as in a picture book. */
    paint?: boolean;
    /** What stands on it. */
    props?: readonly Prop[];
    /** Which way the world goes at a place, as an angle in the arena. The camera looks that way. Without it, up the arena is always up the screen. */
    way?: (at: Point) => number;
}>;

/**
 * What a game gives `createScene3D`.
 *
 * @plain
 */
export type Scene3DOptions = Readonly<{
    /** How the camera follows. */
    camera: ChaseOptions;
    /** A model for each kind. A kind without one isn't drawn. */
    models: Readonly<Record<string, Model>>;
    /** Shown on top of an entity's own model while it has this status. */
    statuses?: Readonly<Record<string, Model>>;
    /** The same table that a flat game has. Pieces fly up and fall down. */
    bursts?: BurstTable;
    /** An arrow of this color at the edge of the screen for each of these kinds that is out of sight. */
    arrows?: Readonly<Record<string, string>>;
    /**
     * Flies the arena along a course through the world, in place of laying it on the
     * ground. The camera then goes with the flight, and `camera` only says how `wide` it
     * sees, and with `distance` where the haze is: it is thick at three times that.
     * With it, `arrows` aren't drawn, and a model's `light`, `hover`, `bobs`, `heads` and `wake` do nothing.
     */
    flight?: FlightOptions;
    /** The world of a level, made once for each. */
    setting: (spec: GameSpec) => Setting;
}>;

/** Sharpness to try, in pixels for each CSS pixel. */
const SHARPNESS = [1.5, 1.15, 0.85, 0.6] as const;
/** The land is cut into squares this wide, so that those out of sight cost nothing. */
const CHUNK = 14;
const MOST_PIECES = 360;
const MOST_FOAM = 140;
const MOST_RINGS = 12;
const MOST_SMOKE = 420;
/** From one puff of smoke to the next, as a part of how wide they are. */
const PUFF = 0.65;
/** Puffs of smoke from bursts. */
const MOST_PUFFS = 220;
/** Pieces fall this much faster each second, unless their burst says how much. */
const FALLS = 14;
const DRAG = 0.3;
/** Slower than this, in arena units a second, is standing still. */
const WALKS = 0.15;
const UP = new Vector3(0, 0, 1);
const NO_PLOT: Plot = { arena: { width: 0, height: 0 } };

/** The one place that knows how the arena lies in the scene: y goes down there, and up here. */
type Plot = Readonly<{ arena: Readonly<{ width: number; height: number }> }>;
const across = (spec: Plot, x: number) => x - spec.arena.width / 2;
const along = (spec: Plot, y: number) => spec.arena.height / 2 - y;

/** Light on one side of a hard edge, and shade on the other. */
function painted(): Material {
    const steps = new Uint8Array([70, 70, 70, 70, 70, 255, 255, 255]);
    const gradientMap = new DataTexture(steps, steps.length, 1, RedFormat);
    gradientMap.needsUpdate = true;
    const material = new MeshToonMaterial({ vertexColors: true, gradientMap });
    // Three has it for every material that knows light, but only lists it for some.
    return Object.assign(material, { flatShading: true });
}

/** The same, with strokes of a wide, dry brush. */
function brushed(): Material {
    const material = painted();
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                '#include <common>\nvarying vec3 vBrush;',
            )
            .replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvBrush = position;',
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vBrush;
                float brushDot(vec2 p) {
                    return fract(sin(dot(p, vec2(12.7, 78.2))) * 4375.5);
                }
                float brush(vec2 p) {
                    vec2 i = floor(p), f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(
                        mix(brushDot(i), brushDot(i + vec2(1, 0)), f.x),
                        mix(brushDot(i + vec2(0, 1)), brushDot(i + vec2(1, 1)), f.x),
                        f.y);
                }`,
            )
            .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                vec2 stroke = vec2(vBrush.x + vBrush.y, vBrush.y - vBrush.x + vBrush.z * 2.0);
                diffuseColor.rgb *= 0.9 + 0.2 * brush(stroke * vec2(0.35, 2.2));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.5),
                    0.3 * smoothstep(0.86, 0.92, brush(stroke * vec2(0.9, 3.4) + 40.0)));`,
            );
    };
    return material;
}

function materialFor(
    { glows, clear }: Pick<Cluster, 'glows' | 'clear'>,
    paint: boolean,
): Material {
    if (!glows && paint) return painted();
    if (!glows)
        return new MeshLambertMaterial({
            flatShading: true,
            vertexColors: true,
        });
    return new MeshBasicMaterial({
        vertexColors: true,
        transparent: clear < 1,
        opacity: clear,
        depthWrite: clear === 1,
    });
}

/** Many copies of one model, drawn together. */
function createCrowd(
    scene: Scene,
    parts: readonly Part[],
    room = 8,
    paint = false,
) {
    const matrix = new Matrix4();
    const inner = new Matrix4();
    const layers = moldParts(parts).map((cluster) => {
        const material = materialFor(cluster, paint);
        const make = (count: number) => {
            const mesh = new InstancedMesh(cluster.geometry, material, count);
            mesh.instanceMatrix.setUsage(DynamicDrawUsage);
            // Its copies are all over the place, so testing the first one is no use.
            mesh.frustumCulled = false;
            // What is see-through lies on the water, which is drawn first.
            if (cluster.clear < 1) mesh.renderOrder = 2;
            scene.add(mesh);
            return mesh;
        };
        return { cluster, make, mesh: make(room) };
    });
    return {
        /** Draws a copy at each of these. `seconds` moves its parts. */
        show(
            copies: readonly Readonly<{
                matrix: Matrix4;
                id: number;
                fold?: number;
                age?: number;
                gone?: number;
                pace?: number;
            }>[],
            seconds: number,
        ) {
            for (const layer of layers) {
                if (copies.length > layer.mesh.instanceMatrix.count) {
                    scene.remove(layer.mesh);
                    layer.mesh.dispose();
                    layer.mesh = layer.make(copies.length * 2);
                }
                const { mesh, cluster } = layer;
                mesh.count = copies.length;
                mesh.visible = copies.length > 0;
                copies.forEach((copy, i) => {
                    if (cluster.motion) {
                        cluster.motion(
                            inner,
                            seconds + copy.id * 0.37,
                            copy.fold,
                            copy.age,
                            copy.gone,
                            copy.pace,
                        );
                        matrix.multiplyMatrices(copy.matrix, inner);
                        mesh.setMatrixAt(i, matrix);
                    } else mesh.setMatrixAt(i, copy.matrix);
                });
                mesh.instanceMatrix.needsUpdate = true;
            }
        },
        /** Whether any of its parts move by themselves. */
        lively: layers.some(({ cluster }) => cluster.motion),
        /** Seconds until all that it flings off lies still. */
        settles: Math.max(0, ...layers.map(({ cluster }) => cluster.settles)),
    };
}

/** Builds the land as flat facets, and the water over the parts that are under 0. */
function addLand(
    scene: Scene,
    spec: Plot,
    { height, color, step = 1, margin = 24 }: Land,
    water: Material | undefined,
    paint: boolean,
) {
    const { arena } = spec;
    const solid = paint
        ? brushed()
        : new MeshLambertMaterial({ vertexColors: true });
    const columns = Math.ceil((arena.width + 2 * margin) / step);
    const rows = Math.ceil((arena.height + 2 * margin) / step);
    // Not too few squares in each, or there are too many to draw one by one.
    const size = Math.max(8, Math.round(CHUNK / step));
    /** Every other corner is a little off, or the grid would show. */
    const corner = (column: number, row: number) => ({
        x:
            column * step -
            margin +
            Math.sin(column * 12.9 + row * 78.2) * step * 0.24,
        y:
            row * step -
            margin +
            Math.sin(column * 39.3 + row * 11.1) * step * 0.24,
    });
    const corners: (Point & { z: number })[] = [];
    for (let row = 0; row <= rows; row++)
        for (let column = 0; column <= columns; column++) {
            const at = corner(column, row);
            corners.push({ ...at, z: height(at) });
        }
    const tint = new Color();
    const mesh = (
        places: number[],
        name: string,
        values: number[],
        each: number,
        material: Material,
    ) => {
        if (places.length === 0) return;
        const geometry = new BufferGeometry();
        const list = (from: number[], size: number) =>
            new BufferAttribute(new Float32Array(from), size);
        geometry.setAttribute('position', list(places, 3));
        geometry.setAttribute(name, list(values, each));
        // Corners aren't shared, so every facet gets its own flat light.
        if (name === 'color') geometry.computeVertexNormals();
        const made = new Mesh(geometry, material);
        made.matrixAutoUpdate = false;
        if (name !== 'color') made.renderOrder = 1;
        scene.add(made);
    };
    for (let top = 0; top < rows; top += size)
        for (let left = 0; left < columns; left += size) {
            const places: number[] = [];
            const colors: number[] = [];
            const wet: number[] = [];
            const depths: number[] = [];
            for (let row = top; row < Math.min(rows, top + size); row++)
                for (
                    let column = left;
                    column < Math.min(columns, left + size);
                    column++
                ) {
                    const first = row * (columns + 1) + column;
                    const [a, b] = [corners[first], corners[first + 1]];
                    const [c, d] = [
                        corners[first + columns + 1],
                        corners[first + columns + 2],
                    ];
                    const facets =
                        (row + column) % 2
                            ? [
                                  [a, c, b],
                                  [b, c, d],
                              ]
                            : [
                                  [a, c, d],
                                  [a, d, b],
                              ];
                    for (const facet of facets) {
                        const mean = (axis: 'x' | 'y' | 'z') =>
                            (facet[0][axis] + facet[1][axis] + facet[2][axis]) /
                            3;
                        const middle = { x: mean('x'), y: mean('y') };
                        tint.set(color(mean('z'), middle));
                        for (const { x, y, z } of facet) {
                            const [wide, long] = [
                                across(spec, x),
                                along(spec, y),
                            ];
                            places.push(wide, long, z);
                            colors.push(tint.r, tint.g, tint.b);
                        }
                        if (water && facet.some(({ z }) => z < 0.05))
                            for (const { x, y, z } of facet) {
                                wet.push(across(spec, x), along(spec, y), 0);
                                depths.push(-z);
                            }
                    }
                }
            mesh(places, 'color', colors, 3, solid);
            if (water) mesh(wet, 'depth', depths, 1, water);
        }
}

/** Water in flat bands, so that it fits the facets around it. */
function createWater({ shallow, deep, foam, under }: Water) {
    return new ShaderMaterial({
        fog: true,
        transparent: under !== undefined,
        depthWrite: under === undefined,
        side: under === undefined ? FrontSide : DoubleSide,
        uniforms: UniformsUtils.merge([
            UniformsLib.fog,
            {
                shallow: { value: new Color(shallow) },
                deep: { value: new Color(deep) },
                foam: { value: new Color(foam) },
                seconds: { value: 0 },
                lamp: { value: new Vector3(0, 0, -1) },
                lampColor: { value: new Color('#000') },
            },
        ]),
        vertexShader: `
            attribute float depth;
            varying float vDepth;
            varying vec2 vPlace;
            #include <fog_pars_vertex>
            void main() {
                vDepth = depth;
                vPlace = position.xy;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `
            uniform vec3 shallow, deep, foam, lamp, lampColor;
            uniform float seconds;
            varying float vDepth;
            varying vec2 vPlace;
            #include <fog_pars_fragment>
            void main() {
                vec2 p = vPlace;
                float swell = sin(p.x * 0.9 + seconds * 0.8 + sin(p.y * 0.7 - seconds * 0.5) * 1.6)
                    * sin(p.y * 1.1 - seconds * 0.6 + sin(p.x * 0.5 + seconds * 0.4) * 1.9);
                float far = clamp((vDepth + swell * 0.14) / 2.0, 0.0, 1.0);
                vec3 color = mix(shallow, deep, floor(far * 5.0 + 0.5) / 5.0);
                float ripple = sin(p.x * 2.3 + seconds * 0.9 + sin(p.y * 1.7 + seconds * 0.6) * 1.4)
                    * sin(p.y * 3.1 - seconds * 1.1 + sin(p.x * 1.3) * 1.2);
                float glint = smoothstep(0.86, 0.93, ripple) * smoothstep(0.0, 0.5, swell);
                color = mix(color, foam, glint * 0.4);
                float edge = 0.16 + 0.09 * sin(seconds * 1.3 + p.x * 0.8 + p.y * 0.6);
                color = mix(color, foam, (1.0 - smoothstep(edge, edge + 0.05, vDepth)) * 0.85);
                float line = abs(vDepth - 0.62 - 0.16 * sin(seconds * 0.7 + p.x * 0.4));
                color = mix(color, foam, (1.0 - smoothstep(0.03, 0.07, line)) * 0.3);
                float near = max(0.0, 1.0 - length(p - lamp.xy) / max(lamp.z, 0.01));
                color += lampColor * near * near * (0.16 + 0.34 * smoothstep(0.45, 0.85, ripple));
                gl_FragColor = vec4(color, CLEAR);
                #include <colorspace_fragment>
                #include <fog_fragment>
            }`.replace(
            'CLEAR',
            under === undefined
                ? '1.0'
                : 'gl_FrontFacing ? mix(0.42, 0.82, smoothstep(16.0, 32.0, cameraPosition.z)) : 0.5',
        ),
    });
}

type Piece = {
    at: Vector3;
    speed: Vector3;
    falls: number;
    size: number;
    left: number;
    life: number;
    color: Color;
};

/** Pieces, rings and foam that fly, spread and fade. */
function createSpecks(
    scene: Scene,
    part: Part,
    most: number,
    size: (part: number) => number,
    fades: boolean,
) {
    const [{ geometry }] = moldParts([part]);
    // Its own colors come one for each copy.
    geometry.deleteAttribute('color');
    const mesh = new InstancedMesh(
        geometry,
        new MeshBasicMaterial({
            transparent: fades,
            opacity: fades ? 0.45 : 1,
            depthWrite: !fades,
        }),
        most,
    );
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    mesh.frustumCulled = false;
    mesh.renderOrder = fades ? 2 : 0;
    mesh.count = 0;
    scene.add(mesh);
    let all: Piece[] = [];
    const matrix = new Matrix4();
    const turn = new Quaternion();
    const wide = new Vector3();
    return {
        add(piece: Omit<Piece, 'left'>) {
            all.push({ ...piece, left: piece.life });
            if (all.length > most) all = all.slice(-most);
        },
        clear() {
            all = [];
        },
        /** Moves them on and draws them. Returns whether any are left. Those that come close to `eye` get small, so that they never fill the picture. */
        move(seconds: number, eye?: Vector3) {
            const keep = DRAG ** seconds;
            for (const piece of all) {
                piece.left -= seconds;
                piece.speed.multiplyScalar(keep);
                piece.speed.z -= piece.falls * seconds;
                piece.at.addScaledVector(piece.speed, seconds);
            }
            all = all.filter(({ left }) => left > 0);
            all.forEach(({ at, size: full, left, life, color }, i) => {
                const near = eye
                    ? Math.min(1, Math.max(0, eye.distanceTo(at) - 5) / 20)
                    : 1;
                wide.setScalar(full * near * size(1 - left / life));
                mesh.setMatrixAt(i, matrix.compose(at, turn, wide));
                mesh.setColorAt(i, color);
            });
            mesh.count = all.length;
            mesh.visible = all.length > 0;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            return all.length > 0;
        },
    };
}

/** Throws if a flight names what the spec doesn't have. */
function checked(spec: GameSpec, flight: FlightOptions): FlightOptions {
    const { follows, starts, rolls, things, smoke } = flight;
    const need = (names: readonly string[], name: string, what: string) => {
        if (!names.includes(name))
            throw new TypeError(
                `Invalid flight: expected a ${what} in the spec, not "${name}"`,
            );
    };
    const kinds = spec.kinds.map(({ id }) => id);
    for (const kind of [follows, Object.keys(things)].flat())
        need(kinds, kind, 'kind');
    const times = [
        ...flight.views.map(({ from }) => from),
        flight.wheels?.up,
        flight.wheels?.down,
    ];
    for (const state of [
        starts,
        flight.stops?.state,
        ...(flight.hovers?.states ?? []),
        ...times.map((time) =>
            typeof time === 'object' ? time.state : undefined,
        ),
    ])
        if (state !== undefined) need(spec.states ?? [], state, 'state');
    for (const counter of [rolls, smoke?.counter])
        if (counter !== undefined)
            need(Object.keys(spec.counters), counter, 'counter');
    return flight;
}

/** The four corners of a frame that is 1 wide, as flat strips this thick. */
function frameShape(thick: number, more = 0): BufferGeometry {
    const [edge, long] = [0.5 + more, 0.17 + 2 * more];
    const places: number[] = [];
    const strip = (x: number, y: number, x2: number, y2: number) =>
        places.push(x, y, 0, x2, y, 0, x2, y2, 0, x, y, 0, x2, y2, 0, x, y2, 0);
    for (const x of [-1, 1])
        for (const y of [-1, 1]) {
            strip(x * edge, y * edge, x * (edge - long), y * (edge - thick));
            strip(x * edge, y * edge, x * (edge - thick), y * (edge - long));
        }
    return new BufferGeometry().setAttribute(
        'position',
        new BufferAttribute(new Float32Array(places), 3),
    );
}

/** The frames that show where a flyer's nose points. */
function createSights(
    scene: Scene,
    {
        color = '#8dffb4',
        locked: hot = '#ffe14d',
        size,
    }: NonNullable<FlightOptions['sights']> & { size: number },
) {
    const [calm, caught] = [new Color(color), new Color(hot)];
    const matrix = new Matrix4();
    const wide = new Vector3();
    const sheet = (thick: number, more: number, paint: string) => {
        const material = new MeshBasicMaterial({
            color: paint,
            fog: false,
            side: DoubleSide,
            // Over everything, or a hill would hide where it goes.
            depthTest: false,
            transparent: true,
        });
        const mesh = new InstancedMesh(frameShape(thick, more), material, 2);
        mesh.frustumCulled = false;
        mesh.renderOrder = more ? 8 : 9;
        scene.add(mesh);
        return mesh;
    };
    // A dark edge, so that it can be seen on any color.
    const edge = sheet(0.115, 0.03, '#241f45');
    const line = sheet(0.055, 0, color);
    /** How much of its way to the other color it has gone. */
    let heat = 0;
    return (
        at: readonly Vector3[],
        much: number,
        locked: boolean,
        faces: Quaternion,
        seconds: number,
    ) => {
        heat += ((locked ? 1 : 0) - heat) * (1 - Math.exp(-14 * seconds));
        line.material.color.copy(calm).lerp(caught, heat);
        for (const mesh of [edge, line]) {
            mesh.visible = much > 0;
            at.forEach((place, i) => {
                // They close in on what they have found.
                wide.setScalar(
                    size * (i ? 0.75 : 1) * much * (1 - 0.16 * heat),
                );
                mesh.setMatrixAt(i, matrix.compose(place, faces, wide));
            });
            mesh.instanceMatrix.needsUpdate = true;
        }
    };
}

/** One level, ready to draw. */
function build(spec: GameSpec, options: Scene3DOptions) {
    const setting = options.setting(spec);
    const { land, props = [], way } = setting;
    /** The world, which is larger than the window of a flight. */
    const plot: Plot = { arena: setting.size ?? spec.arena };
    const scene = new Scene();
    scene.background = new Color(setting.haze);
    const { distance } = options.camera;
    scene.fog = new Fog(setting.haze, distance * 1.25, distance * 3);
    scene.add(new HemisphereLight(setting.shade, setting.haze, 2.2));
    const sun = new DirectionalLight(setting.light, 2.2);
    sun.position.set(-0.7, 0.45, 0.75);
    scene.add(sun);
    const water = setting.water && createWater(setting.water);
    const paint = setting.paint === true;
    if (land) addLand(scene, plot, land, water, paint);
    /** How high something stands: on the land, or on the water. */
    const ground = (at: Point) => Math.max(0, land?.height(at) ?? 0);

    const crowds = new Map(
        // A status may have the name of a kind.
        [
            ...Object.entries(options.models).map(
                ([id, model]) => [`kind ${id}`, model] as const,
            ),
            ...Object.entries(options.statuses ?? {}).map(
                ([id, model]) => [`status ${id}`, model] as const,
            ),
        ].map(([look, { parts }]) => [
            look,
            createCrowd(scene, parts, 8, paint),
        ]),
    );
    const shades = createCrowd(
        scene,
        [{ shape: 'disc', color: '#050a1c', size: 1, clear: 0.34 }],
        24,
    );
    const lights = Object.entries(options.models).flatMap(
        ([kind, { light }]) => {
            if (!light) return [];
            const lamp = new PointLight(light.color, 0, light.reach, 1.1);
            scene.add(lamp);
            return [{ kind, lamp, light }];
        },
    );
    const stands = props.map(({ parts, at }) => {
        const crowd = createCrowd(scene, parts, at.length, paint);
        const copies = at.map(({ x, y, size = 1, turn = 0, up = 0 }, id) => ({
            id,
            matrix: new Matrix4().compose(
                new Vector3(
                    across(plot, x),
                    along(plot, y),
                    (land?.height({ x, y }) ?? 0) + up,
                ),
                new Quaternion().setFromAxisAngle(UP, (turn * Math.PI) / 180),
                new Vector3(size, size, size),
            ),
        }));
        crowd.show(copies, 0);
        return { crowd, copies };
    });
    const { flight: planned } = options;
    const smoke = planned?.smoke;
    return {
        spec,
        plot,
        flight: planned && createFlight(checked(spec, planned), spec.arena),
        smoke:
            smoke &&
            createSpecks(
                scene,
                { shape: 'rock', color: '#fff', size: 1 },
                MOST_SMOKE,
                (part) => Math.min(1, 0.4 + part * 5) * (1 - part ** 2),
                false,
            ),
        scene,
        water,
        haze: new Color(setting.haze),
        under: setting.water?.under
            ? new Color(setting.water.under)
            : undefined,
        ground,
        crowds,
        shades,
        lights,
        stands,
        sights:
            planned?.sights &&
            createSights(scene, {
                size: spec.arena.width * 0.18,
                ...planned.sights,
            }),
        chase: createChase(options.camera, way, ground),
        pieces: createSpecks(
            scene,
            { shape: 'crystal', color: '#fff', size: 1 },
            MOST_PIECES,
            (part) => 1 - part,
            false,
        ),
        clouds: createSpecks(
            scene,
            { shape: 'ball', color: '#fff', size: 1 },
            MOST_PUFFS,
            (part) => Math.min(1, 0.35 + part * 3) * (1 - part ** 3),
            false,
        ),
        foam: createSpecks(
            scene,
            { shape: 'disc', color: '#fff', size: 1 },
            MOST_FOAM,
            (part) => (part < 0.25 ? part * 4 : (1 - part) * 1.33),
            true,
        ),
        rings: createSpecks(
            scene,
            { shape: 'ring', color: '#fff', size: 2, thick: 0.06 },
            MOST_RINGS,
            (part) => 1 - (1 - part) ** 3,
            true,
        ),
        dispose() {
            scene.traverse((thing) => {
                const { geometry, material } = thing as Partial<Mesh>;
                geometry?.dispose();
                // Before its material, which wouldn't take it along.
                for (const surface of [material ?? []].flat())
                    if (surface instanceof MeshToonMaterial)
                        surface.gradientMap?.dispose();
                for (const surface of [material ?? []].flat())
                    surface.dispose();
                if (thing instanceof InstancedMesh) thing.dispose();
            });
        },
    };
}
type World = ReturnType<typeof build>;

/**
 * Draws a game in 3D on `canvas`, from the same snapshots that a flat game draws. Give
 * the scaffold a function that calls this as `scene3d`, and it does the rest. The camera
 * follows from behind, and `steer` keeps a thumb that slides up going up the screen.
 *
 * Returns undefined on a device without a graphics processor, so that the page can
 * draw the flat game instead. `force` draws there too, slowly, for pictures and tests. If
 * the game can't keep up, it gets less sharp.
 *
 * Give it a function of the level's rules for levels that differ in more than their `setting`, such as
 * flights with a course of their own. It is asked once for each level.
 */
export function createScene3D(
    canvas: HTMLCanvasElement,
    given: Scene3DOptions | ((spec: GameSpec) => Scene3DOptions),
    force = false,
): Scene3D | undefined {
    const context = canvas.getContext('webgl2', {
        alpha: false,
        antialias: true,
        failIfMajorPerformanceCaveat: !force,
        powerPreference: 'high-performance',
    });
    if (!context || (!force && isSoftware(context))) return undefined;
    const renderer = new WebGLRenderer({ canvas, context });
    const camera = new PerspectiveCamera();
    camera.up.copy(UP);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** Those of the level that is loaded. Nothing asks for them before the first one is. */
    let options = given as Scene3DOptions;
    let world: World | undefined;
    /** The last level, kept until the next one has used its shaders. */
    let old: World | undefined;
    let view: ChaseView | undefined;
    /** What is known of each entity that is drawn. */
    let seen = new Map<
        number,
        Point & { way: number; age: number; gone: number; pace: number }
    >();
    /** Since when each entity has been of its kind, in seconds of the game. */
    let turned = new Map<number, { kind: string; since: number }>();
    let words: { at: Vector3; text: string; color: string; left: number }[] =
        [];
    /** Where smoke last came out, and which color it has. */
    let puffs: { at: Vector3[]; color: number } = { at: [], color: 0 };
    let shaking = { far: 0, left: 0, life: 1 };
    let seconds = 0;
    let sharpness: number = SHARPNESS[0];
    let [width, height] = [0, 0];

    function size() {
        if (!width) return;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, sharpness));
        renderer.setSize(width, height, false);
    }
    const pace = createPace(SHARPNESS, (next) => {
        sharpness = next;
        size();
    });

    /** A place in a flight's world, in the scene. */
    const vector = ({ x, y, z }: Spot) =>
        new Vector3(
            across(world?.plot ?? NO_PLOT, x),
            along(world?.plot ?? NO_PLOT, y),
            z,
        );

    /** Seconds that this entity has been of its kind. */
    const ageOf = ({ id, kind }: { id: number; kind: string }) =>
        seconds - (turned.get(id)?.since ?? seconds);
    /** Notes which entities are there, and which have turned into another kind. */
    function notice({ entities }: Frame) {
        const now: typeof turned = new Map();
        for (const { id, kind } of entities) {
            const was = turned.get(id);
            now.set(id, was?.kind === kind ? was : { kind, since: seconds });
        }
        turned = now;
    }

    /** Puts every entity where the flight has it, and leaves smoke. */
    function fly(frame: Frame) {
        if (!world?.flight) return;
        const { flight, ground, crowds, shades } = world;
        const copies = new Map<
            string,
            { matrix: Matrix4; id: number; fold: number; age: number }[]
        >();
        const under: { matrix: Matrix4; id: number }[] = [];
        for (const entity of frame.entities) {
            const { kind, statuses = [] } = entity;
            const looks = [
                [`kind ${kind}`, options.models[kind]] as const,
                ...statuses.map(
                    (one) =>
                        [`status ${one}`, options.statuses?.[one]] as const,
                ),
            ].filter(([, model]) => model);
            if (!looks.length) continue;
            const { at, forward, up, turn, fold } = flight.pose(entity);
            const place = vector(at);
            const ahead = new Vector3(forward.x, -forward.y, forward.z);
            const high = new Vector3(up.x, -up.y, up.z);
            const matrix = new Matrix4()
                .makeBasis(ahead, high.clone().cross(ahead), high)
                .multiply(
                    new Matrix4().makeRotationFromEuler(
                        // Leans first, then puts its nose up, then turns.
                        new Euler(turn.lean, -turn.up, -turn.right, 'ZYX'),
                    ),
                )
                .setPosition(place);
            for (const [look, model] of looks) {
                const list = copies.get(look) ?? [];
                // All of a kind move in step, or one would jump as it turns into the next kind.
                list.push({ id: 0, matrix, fold, age: ageOf(entity) });
                copies.set(look, list);
                if (!model?.shadow) continue;
                const floor = ground(at) + 0.12;
                under.push({
                    id: 0,
                    matrix: new Matrix4()
                        .makeScale(model.shadow, model.shadow, 1)
                        .setPosition(place.x, place.y, floor),
                });
            }
            if (![options.flight?.follows].flat().includes(kind)) continue;
            if (!options.flight?.wheels || fold > 0.5) puff(matrix);
            else puffs.at = [];
        }
        for (const [look, crowd] of crowds)
            crowd.show(copies.get(look) ?? [], calm ? 0 : seconds);
        shades.show(under, 0);
        if (world.water)
            world.water.uniforms.seconds.value = calm ? 0 : seconds;
    }

    /** Leaves puffs all the way from where the flyer was, however fast frames come. */
    function puff(now: Matrix4) {
        const look = options.flight?.smoke;
        if (!world?.smoke || !look) return;
        const { from, colors, size: wide = 0.7, seconds: life = 3 } = look;
        const color = new Color(colors[puffs.color % colors.length]);
        const tips = from.map((tip) => new Vector3(...tip).applyMatrix4(now));
        const long = puffs.at.length ? puffs.at[0].distanceTo(tips[0]) : 0;
        const count = Math.floor(long / (wide * PUFF));
        if (puffs.at.length && count === 0) return;
        for (let i = 1; i <= Math.min(count, 40); i++)
            tips.forEach((tip, which) => {
                world?.smoke?.add({
                    at: puffs.at[which].clone().lerp(tip, i / count),
                    speed: new Vector3(),
                    falls: 0,
                    size: wide,
                    life,
                    color,
                });
            });
        puffs.at = tips;
    }

    /** Shows a burst from the game's table at a place. */
    function burst(name: string, at: Point, says?: string) {
        const table = options.bursts;
        if (!world || !table) return;
        const { spec, ground, pieces, clouds, rings, flight } = world;
        const look = table.bursts[name];
        const { colors, speed = 8, seconds: life = 0.6, falls = FALLS } = look;
        const other = look.ring || look.says !== undefined || look.shake;
        const { count = other ? 0 : 12 } = look;
        const from = flight
            ? vector(flight.spot(at))
            : new Vector3(
                  across(spec, at.x),
                  along(spec, at.y),
                  ground(at) + 0.9,
              );
        for (let i = 0; i < count; i++) {
            const way = Math.random() * Math.PI * 2;
            const fast = speed * (0.25 + 0.75 * Math.random());
            (look.puffs ? clouds : pieces).add({
                at: from.clone(),
                speed: new Vector3(
                    Math.cos(way) * fast,
                    Math.sin(way) * fast,
                    fast * (0.4 + 0.8 * Math.random()),
                ),
                falls,
                size: (look.size ?? 0.3) * (1 + 0.6 * Math.random()),
                life: life * (0.6 + 0.6 * Math.random()),
                color: new Color(colors[i % colors.length]),
            });
        }
        if (look.ring)
            rings.add({
                at: from.clone().setZ(from.z - 0.6),
                speed: new Vector3(),
                falls: 0,
                size: look.ring,
                life,
                color: new Color(colors[0]),
            });
        if (says)
            words.push({ at: from, text: says, color: colors[0], left: 1.1 });
        if (look.shake && !calm)
            shaking = { far: look.shake, left: life, life };
    }

    /** Puts every entity where it is now. */
    function arrange({ entities }: Frame, passed: number) {
        if (!world) return;
        const { spec, ground, crowds, shades, lights, water, foam } = world;
        const known: typeof seen = new Map();
        const copies = new Map<
            string,
            {
                matrix: Matrix4;
                id: number;
                age: number;
                gone: number;
                pace: number;
            }[]
        >();
        const under: { matrix: Matrix4; id: number }[] = [];
        for (const { id, kind, at, statuses = [] } of entities) {
            const model = options.models[kind];
            if (!model && !statuses.some((one) => options.statuses?.[one]))
                continue;
            const was = seen.get(id);
            let way = was?.way ?? 0;
            const [dx, dy] = [at.x - (was?.x ?? at.x), at.y - (was?.y ?? at.y)];
            const far = Math.hypot(dx, dy);
            if (model?.heads && far > 0.0005 && passed > 0) {
                const turn = Math.atan2(dy, dx) - way;
                const short = Math.atan2(Math.sin(turn), Math.cos(turn));
                // It turns at once the first time, and little when it hardly moves.
                const hard = Math.min(1, far / passed / 2);
                way +=
                    short *
                    (was && was.age > 0 ? 1 - Math.exp(-9 * passed * hard) : 1);
            }
            // It stays new until it has moved, so that a shot never flies sideways.
            const age = (was?.age ?? 0) + (was ? passed : 0);
            // Legs go as far as it does, and come to rest when it stops.
            const gone = (was?.gone ?? 0) + far;
            const walks = !calm && passed > 0 && far / passed > WALKS;
            const pace =
                (was?.pace ?? 0) +
                ((walks ? 1 : 0) - (was?.pace ?? 0)) *
                    (1 - Math.exp(-10 * passed));
            known.set(id, { ...at, way, age, gone, pace });
            const place = new Vector3(across(spec, at.x), along(spec, at.y), 0);
            const floor = ground(at);
            const grown = calm ? 1 : Math.min(1, 0.35 + age * 4);
            for (const [look, one] of [
                [`kind ${kind}`, model],
                ...statuses.map(
                    (status) =>
                        [
                            `status ${status}`,
                            options.statuses?.[status],
                        ] as const,
                ),
            ] as const) {
                if (!one) continue;
                const { hover = 0, bobs = 0 } = one;
                const rock = calm ? 0 : bobs;
                place.z =
                    floor + hover + Math.sin(seconds * 1.9 + id) * rock * 0.5;
                const turn = new Quaternion().setFromAxisAngle(UP, -way);
                if (rock)
                    turn.multiply(
                        new Quaternion(
                            Math.sin(seconds * 1.4 + id * 2) * rock * 0.25,
                            Math.sin(seconds * 1.1 + id) * rock * 0.16,
                            0,
                            1,
                        ).normalize(),
                    );
                const list = copies.get(look) ?? [];
                list.push({
                    id,
                    age: ageOf({ id, kind }),
                    gone,
                    pace,
                    matrix: new Matrix4().compose(
                        place,
                        turn,
                        new Vector3(grown, grown, grown),
                    ),
                });
                copies.set(look, list);
                if (one.shadow)
                    under.push({
                        id,
                        matrix: new Matrix4().compose(
                            new Vector3(place.x, place.y, floor + 0.07),
                            new Quaternion(),
                            new Vector3(one.shadow, one.shadow, 1),
                        ),
                    });
            }
            if (model?.wake && was && far > 0.002) {
                const { color, back, side } = model.wake;
                const [x, y] = [Math.cos(way), Math.sin(way)];
                for (const edge of [-side, side]) {
                    // As many as it is far, however fast frames come.
                    if (Math.random() > far * 5) continue;
                    foam.add({
                        at: new Vector3(
                            across(spec, at.x - x * back - y * edge),
                            along(spec, at.y - y * back + x * edge),
                            0.05 + Math.random() * 0.04,
                        ),
                        speed: new Vector3(-y * edge, -x * edge, 0),
                        falls: 0,
                        size: 0.6 + Math.random() * 0.6,
                        life: 0.9 + Math.random() * 0.6,
                        color: new Color(color),
                    });
                }
            }
        }
        seen = known;
        for (const [look, crowd] of crowds)
            crowd.show(copies.get(look) ?? [], calm ? 0 : seconds);
        shades.show(under, 0);
        lights.forEach(({ kind, lamp, light }, i) => {
            const lit = entities.find((entity) => entity.kind === kind)?.at;
            lamp.intensity = lit ? light.reach * 2.2 : 0;
            if (lit)
                lamp.position.set(
                    across(spec, lit.x),
                    along(spec, lit.y),
                    ground(lit) + light.up,
                );
            // The first one also shines on the water.
            if (i > 0 || !water) return;
            const { lamp: on, lampColor } = water.uniforms;
            on.value.set(lamp.position.x, lamp.position.y, light.reach);
            lampColor.value.set(lit ? light.color : '#000');
        });
        if (water) water.uniforms.seconds.value = calm ? 0 : seconds;
    }

    /** How far off its place a shake has the camera in this frame, along each way. */
    function shakes(passed: number) {
        shaking.left = Math.max(0, shaking.left - passed);
        const shake = shaking.far * (shaking.left / shaking.life) ** 2;
        return () => (Math.random() * 2 - 1) * shake;
    }

    function aim(frame: Frame, passed: number) {
        if (!world) return;
        if (world.flight) {
            const { wide = 25, distance } = options.camera;
            // Seeing wider than the camera is placed for feels fast.
            camera.fov =
                wide * 2 * (1 + (calm ? 0 : world.flight.rush() * 0.3));
            camera.aspect = width / Math.max(1, height);
            camera.near = 1;
            camera.far = distance * 4;
            camera.updateProjectionMatrix();
            const tall = Math.tan((wide * Math.PI) / 180);
            const { eye, to } = world.flight.camera(tall, tall * camera.aspect);
            const some = shakes(passed);
            camera.position
                .copy(vector(eye))
                .add(new Vector3(some(), some(), some()));
            camera.lookAt(vector(to));
            if (!calm) camera.rotateZ(-world.flight.tilt());
            camera.updateMatrixWorld();
            soak(camera.position.z < 0, distance);
            const { at, much, locked } = world.flight.sights(frame.entities);
            world.sights?.(
                at.map(vector),
                much,
                locked,
                camera.quaternion,
                passed,
            );
            return;
        }
        const { follows, with: other, wide = 25 } = options.camera;
        const find = (kind?: string) =>
            frame.entities.find((entity) => entity.kind === kind)?.at;
        view = world.chase.move(passed, find(follows), find(other));
        const { eye, to } = view;
        camera.fov = wide * 2;
        camera.aspect = width / Math.max(1, height);
        camera.near = 1;
        camera.far = options.camera.distance * 4;
        camera.updateProjectionMatrix();
        const some = shakes(passed);
        camera.position.set(
            across(world.spec, eye.x) + some(),
            along(world.spec, eye.y) + some(),
            eye.z + some(),
        );
        camera.lookAt(across(world.spec, to.x), along(world.spec, to.y), 0.5);
        camera.updateMatrixWorld();
    }

    /** The haze is thicker under water, and has its color. */
    function soak(wet: boolean, distance: number) {
        if (!world?.under) return;
        const { scene, under, haze } = world;
        const color = wet ? under : haze;
        (scene.background as Color).copy(color);
        const fog = scene.fog as Fog;
        fog.color.copy(color);
        fog.near = distance * (wet ? 0.45 : 1.25);
        fog.far = distance * (wet ? 1.9 : 3);
    }

    /** Points at what comes from outside the picture. */
    function point(g: CanvasRenderingContext2D, frame: Frame) {
        if (!world || !options.arrows || options.flight) return;
        const { spec, ground } = world;
        const { canvas: page } = g;
        const { unit } = frame;
        for (const { kind, at } of frame.entities) {
            const color = options.arrows[kind];
            if (!color) continue;
            const spot = new Vector3(
                across(spec, at.x),
                along(spec, at.y),
                ground(at) + (options.models[kind]?.hover ?? 0),
            ).applyMatrix4(camera.matrixWorldInverse);
            // What is behind the camera comes from below.
            const deep = Math.max(1, -spot.z);
            const tall = Math.tan((camera.fov * Math.PI) / 360);
            const x = spot.x / (deep * tall * camera.aspect);
            const y = -spot.y / (deep * tall);
            const out = Math.max(Math.abs(x), Math.abs(y));
            if (out <= 1) continue;
            const [wide, high] = [page.width / 2, page.height / 2];
            const edge = 1.5 * unit;
            const place = {
                x: wide + (x / out) * (wide - edge),
                y: high + (y / out) * (high - edge),
            };
            g.save();
            g.setTransform(1, 0, 0, 1, place.x, place.y);
            g.rotate(Math.atan2(y * high, x * wide));
            g.beginPath();
            g.moveTo(unit, 0);
            g.lineTo(-0.7 * unit, -0.85 * unit);
            g.lineTo(-0.25 * unit, 0);
            g.lineTo(-0.7 * unit, 0.85 * unit);
            g.closePath();
            g.lineJoin = 'round';
            g.lineWidth = 0.35 * unit;
            g.strokeStyle = '#0b1530';
            g.stroke();
            g.fillStyle = color;
            g.fill();
            g.restore();
        }
    }

    /** Words that float up are flat, over everything else. */
    function write(g: CanvasRenderingContext2D, unit: number, passed: number) {
        for (const word of words) word.left -= passed;
        words = words.filter(({ left }) => left > 0);
        if (!words.length) return;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.textAlign = 'center';
        g.font = `800 ${Math.round(
            1.4 * unit,
        )}px ui-rounded, system-ui, sans-serif`;
        for (const { at, text, color, left } of words) {
            const spot = at.clone();
            spot.z += 1.5 + (1.1 - left) * 2;
            spot.project(camera);
            const half = g.measureText(text).width / 2 + unit * 0.3;
            const x = ((spot.x + 1) / 2) * g.canvas.width;
            g.globalAlpha = Math.min(1, left * 3);
            g.lineWidth = unit * 0.25;
            g.strokeStyle = '#0b1530b0';
            g.fillStyle = color;
            const place = [
                Math.max(half, Math.min(g.canvas.width - half, x)),
                ((1 - spot.y) / 2) * g.canvas.height,
            ] as const;
            g.strokeText(text, ...place);
            g.fillText(text, ...place);
        }
        g.restore();
    }

    return {
        /** Goes to the start of a run. Only other rules need another world. */
        load(spec: GameSpec) {
            if (world?.spec !== spec) {
                if (typeof given === 'function') options = given(spec);
                if (options.bursts) checkBursts(spec, options.bursts);
                old?.dispose();
                old = world;
                world = build(spec, options);
            }
            world.chase.reset();
            world.flight?.reset();
            puffs = { at: [], color: 0 };
            for (const some of [
                world.pieces,
                world.clouds,
                world.foam,
                world.rings,
                world.smoke,
            ])
                some?.clear();
            seen = new Map();
            turned = new Map();
            words = [];
            shaking.left = 0;
        },
        /** Fits the picture to its place on the page, in CSS pixels. */
        resize(wide: number, tall: number) {
            [width, height] = [wide, tall];
            size();
        },
        /** Sets off what this tick calls for. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            if (!world) return;
            world.flight?.ticked(before, after);
            const paint = options.flight?.smoke?.counter;
            if (paint && after.counters[paint] > before.counters[paint])
                puffs.color++;
            if (!options.bursts) return;
            for (const { burst: name, at, says } of burstsFor(
                world.spec,
                options.bursts,
                before,
                after,
            ))
                burst(name, at, says);
        },
        /** Draws one frame, and the words that float over it on `g`. Returns whether something still moves by itself. */
        draw(
            frame: Frame,
            g: CanvasRenderingContext2D,
            playing: boolean,
        ): boolean {
            if (!world || !width) return false;
            const passed = frame.seconds;
            if (playing && !force) pace(passed);
            seconds += passed;
            notice(frame);
            if (world.flight) {
                world.flight.move(frame);
                fly(frame);
            } else arrange(frame, passed);
            for (const { crowd, copies } of world.stands)
                if (crowd.lively && !calm) crowd.show(copies, seconds);
            const busy = [world.pieces, world.clouds, world.foam, world.rings]
                .map((some) => some.move(passed))
                .concat(world.smoke?.move(passed, camera.position) ?? false)
                .some(Boolean);
            aim(frame, passed);
            renderer.render(world.scene, camera);
            if (playing) point(g, frame);
            write(g, frame.unit, passed);
            old?.dispose();
            old = undefined;
            // Pieces that still fly, also when the game is over.
            const flies = [...turned.values()].some(
                ({ kind, since }) =>
                    seconds - since <
                    (world?.crowds.get(`kind ${kind}`)?.settles ?? 0),
            );
            return (
                busy ||
                flies ||
                words.length > 0 ||
                shaking.left > 0 ||
                view?.moving === true
            );
        },
        /** Turns a stick into a way in the arena, so that up is always up the screen. */
        steer: (stick: Point): Point =>
            world && !world.flight ? world.chase.steer(stick) : stick,
        /** The corners of the ground that the screen shows, for a map. Nothing farther than `most` arena units. */
        shows(most: number): Point[] {
            if (!world || !view) return [];
            const { spec } = world;
            const { eye } = view;
            return [
                [-1, 1],
                [1, 1],
                [1, -1],
                [-1, -1],
            ].map(([x, y]) => {
                const ray = new Vector3(x, y, 0.5)
                    .unproject(camera)
                    .sub(camera.position);
                const flat = new Vector2(ray.x, ray.y);
                const long = flat.length() || 1;
                const far =
                    ray.z < 0 ? Math.min(most, (eye.z / -ray.z) * long) : most;
                return {
                    x:
                        camera.position.x +
                        (ray.x / long) * far +
                        spec.arena.width / 2,
                    y:
                        spec.arena.height / 2 -
                        camera.position.y -
                        (ray.y / long) * far,
                };
            });
        },
    };
}
