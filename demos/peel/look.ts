/** Draws the peel, the fruit and the table with ThreeJS. */
import {
    BufferAttribute,
    BufferGeometry,
    Color,
    DirectionalLight,
    DoubleSide,
    DynamicDrawUsage,
    Group,
    HemisphereLight,
    Matrix4,
    Mesh,
    MeshLambertMaterial,
    MeshStandardMaterial,
    PCFShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    Quaternion,
    Raycaster,
    Scene,
    SphereGeometry,
    type Texture,
    Vector2,
    Vector3,
    type WebGLCubeRenderTarget,
    WebGLRenderer,
} from 'three';
import { createPace } from '../../src/gamespec/pace';
import { isSoftware } from '../../src/gamespec/software';
import { SEGMENTS, STEM, paintFruit, paintSkin, paintWood } from './paint';
import { type Net, ORANGE, type Peel, TABLE, type Vector } from './peel';

/** Points and triangles for the lids of each cell, outside and inside, and for the walls of a torn one. */
const LIDS = { points: 14, triangles: 12 };
const WALLS = { points: 12, triangles: 12 };
const OUTSIDE = 0.02;
const INSIDE = 0.03;
/** The least room around the middle, in ball radii. */
const ROOM = 1.72;
/** Dots per CSS pixel without a graphics processor. */
const SOFT = 0.3;

/** Where each cell's corners are in its own flat frame, for torn edges. */
function measure(net: Net) {
    const { cells, rest, ring, sides } = net;
    const frames = new Float32Array(cells * 6);
    const ways = new Float32Array(cells * 12);
    const corners = new Float32Array(cells * 18);
    const ragged = new Float32Array(cells * 6);
    const point = (i: number) => new Vector3().fromArray(rest, i * 3);
    for (let i = 0; i < cells; i++) {
        const at = point(i);
        const out = at.clone().normalize();
        const first = point(ring[i * 6]).sub(at);
        const t = first.addScaledVector(out, -first.dot(out)).normalize();
        const b = new Vector3().crossVectors(out, t);
        frames.set([...t.toArray(), ...out.toArray()], i * 6);
        for (let k = 0; k < sides[i]; k++) {
            const j = ring[i * 6 + k];
            const l = ring[i * 6 + ((k + 1) % sides[i])];
            const to = point(j).sub(at);
            ways.set([to.dot(t), to.dot(b)], i * 12 + k * 2);
            const corner = point(j).add(point(l)).add(at).divideScalar(3).sub(at);
            corners.set(
                [corner.dot(t), corner.dot(b), corner.dot(out)],
                i * 18 + k * 3,
            );
            const luck = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
            ragged[i * 6 + k] = luck - Math.floor(luck);
        }
    }
    return { frames, ways, corners, ragged };
}

/** Which points make the triangles of each cell. Lids face out. */
function lidIndex(cells: number) {
    const index = new Uint32Array(cells * LIDS.triangles * 3);
    for (let cell = 0, n = 0; cell < cells; cell++) {
        const p = cell * LIDS.points;
        for (let k = 0; k < 6; k++, n += 6) {
            const next = (k + 1) % 6;
            index.set([p, p + 1 + k, p + 1 + next], n);
            index.set([p + 7, p + 8 + next, p + 8 + k], n + 3);
        }
    }
    return index;
}
function wallIndex(cells: number) {
    const index = new Uint32Array(cells * WALLS.triangles * 3);
    for (let cell = 0, n = 0; cell < cells; cell++) {
        const p = cell * WALLS.points;
        for (let k = 0; k < 6; k++, n += 6) {
            const [a, b] = [p + k, p + ((k + 1) % 6)];
            index.set([a, a + 6, b, b, a + 6, b + 6], n);
        }
    }
    return index;
}

/** Room for the points of so many cells, in small numbers, as they are sent again each frame. */
function sheet(points: number, index: Uint32Array) {
    const shape = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array(points * 3), 3);
    const normal = new BufferAttribute(new Int8Array(points * 4), 4, true);
    const rest = new BufferAttribute(new Int16Array(points * 4), 4, true);
    // Outside or inside, and how strained.
    const mark = new BufferAttribute(new Uint8Array(points * 4), 4, true);
    for (const [name, part] of Object.entries({ position, normal, rest, mark }))
        shape.setAttribute(name, part.setUsage(DynamicDrawUsage));
    shape.setIndex(new BufferAttribute(index, 1));
    return { shape, position, normal, rest, mark, points: 0 };
}
type Sheet = ReturnType<typeof sheet>;

/** Bumps from the height in a picture's alpha, with no more pictures to load. */
const BUMPS = `
    {
        vec3 across = dFdx(-vViewPosition), down = dFdy(-vViewPosition);
        vec3 r1 = cross(down, normal), r2 = cross(normal, across);
        float size = dot(across, r1);
        vec3 slope = sign(size) * (dFdx(high) * r1 + dFdy(high) * r2);
        normal = normalize(abs(size) * normal - bumps * slope);
    }`;

function dressed(
    options: ConstructorParameters<typeof MeshStandardMaterial>[0],
    picture: { value: Texture | null },
    color: string,
    bumps: number,
) {
    const { side } = options ?? {};
    const material = bumps
        ? new MeshStandardMaterial(options)
        : new MeshLambertMaterial({ side });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.picture = picture;
        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
attribute vec3 rest;
attribute vec2 mark;
varying vec3 vRest;
varying vec2 vMark;`,
            )
            .replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvRest = rest; vMark = mark;',
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
uniform samplerCube picture;
varying vec3 vRest;
varying vec2 vMark;`,
            )
            .replace(
                '#include <color_fragment>',
                `vec4 seen = textureCube(picture, vRest);
float high = seen.a;
float bumps = ${bumps.toFixed(4)};
${color}`,
            )
            .replace('#include <normal_fragment_maps>', bumps ? BUMPS : '');
    };
    return material;
}

export function createLook(canvas: HTMLCanvasElement, best = false) {
    const probe = document.createElement('canvas').getContext('webgl2');
    // Without a graphics processor there is far less to draw.
    const plain = !best && probe !== null && isSoftware(probe);
    probe?.getExtension('WEBGL_lose_context')?.loseContext();
    const renderer = new WebGLRenderer({
        canvas,
        antialias: !plain,
        powerPreference: 'high-performance',
    });
    renderer.shadowMap.enabled = !plain;
    renderer.shadowMap.type = PCFShadowMap;
    const scene = new Scene();
    scene.background = new Color('#2a1710');
    const camera = new PerspectiveCamera(30, 1, 1, 20);

    scene.add(new HemisphereLight('#fff1df', '#7a4a30', 1.5));
    const sun = new DirectionalLight('#fff3e0', 2.9);
    sun.position.set(-2.4, 2.9, 6);
    sun.castShadow = !plain;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
        left: -3,
        right: 3,
        top: 3,
        bottom: -3,
        near: 1,
        far: 12,
    });
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun);

    const wood = paintWood(renderer, plain ? 64 : 1024);
    const table = new Mesh(
        new PlaneGeometry(14, 14),
        plain
            ? new MeshLambertMaterial({ map: wood })
            : new MeshStandardMaterial({ map: wood, roughness: 0.55 }),
    );
    // The picture holds square roots of its colors.
    table.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            'vec3 grained = texture2D(map, vMapUv).rgb; diffuseColor.rgb *= grained * grained;',
        );
    };
    table.position.z = TABLE - INSIDE - 0.01;
    table.receiveShadow = true;
    scene.add(table);

    const skinPicture = { value: null as Texture | null };
    const fruitPicture = {
        value: paintFruit(renderer, plain ? 48 : 512).texture as Texture,
    };
    const skinMaterial = dressed(
        { roughness: 0.42, side: DoubleSide },
        skinPicture,
        `vec3 pith = vec3(1., .87, .66) * (.86 + .2 * high);
vec3 peel = seen.rgb * seen.rgb;
float inner = smoothstep(.35, .65, vMark.x);
// Stretched skin goes pale just before it tears.
float pale = smoothstep(.72, 1., vMark.y);
peel = mix(peel, vec3(1., .86, .56), pale * .7);
diffuseColor.rgb = mix(peel, pith, inner);
bumps *= 1. - .6 * inner;`,
        plain ? 0 : 0.01,
    );
    const fruitMaterial = dressed(
        { roughness: 0.34 },
        fruitPicture,
        'diffuseColor.rgb = seen.rgb * seen.rgb;',
        plain ? 0 : 0.022,
    );

    /** What rolls: the fruit, and the skin that nobody has touched yet. */
    const rolling = new Group();
    scene.add(rolling);
    {
        const shape = new SphereGeometry(1, plain ? 24 : 90, plain ? 14 : 60);
        const stem = new Vector3(...STEM).normalize();
        const side = new Vector3()
            .crossVectors(stem, new Vector3(0, 0, 1))
            .normalize();
        const up = new Vector3().crossVectors(stem, side);
        const position = shape.getAttribute('position');
        const rest = new Float32Array(position.count * 3);
        const p = new Vector3();
        for (let i = 0; i < position.count; i++) {
            p.fromBufferAttribute(position, i).normalize();
            rest.set(p.toArray(), i * 3);
            const along = p.dot(stem);
            const turn = Math.atan2(p.dot(up), p.dot(side));
            const crease = Math.abs(Math.cos((turn * SEGMENTS) / 2)) ** 12;
            const flat = 1 - along * along;
            p.multiplyScalar(
                0.965 - 0.035 * crease * flat - 0.05 * along ** 8,
            );
            position.setXYZ(i, p.x, p.y, p.z);
        }
        shape.setAttribute('rest', new BufferAttribute(rest, 3));
        shape.setAttribute(
            'mark',
            new BufferAttribute(new Float32Array(position.count * 2), 2),
        );
        shape.computeVertexNormals();
        const fruit = new Mesh(shape, fruitMaterial);
        fruit.castShadow = fruit.receiveShadow = true;
        rolling.add(fruit);
    }

    const parts: Group = new Group();
    scene.add(parts);
    let peel: Peel;
    let shapes: ReturnType<typeof measure>;
    let painted: WebGLCubeRenderTarget | undefined;
    /** The frame of each cell now: a way along it, and the way out. */
    let frames: Float32Array;
    let still: { shape: BufferGeometry; index: Uint16Array };
    let moving: Sheet[];
    let quiet: Uint8Array;
    let active: number[] = [];

    /** Works out how a cell lies. */
    function turn(i: number) {
        const { net, at, stuck, whole, roll } = peel;
        const { ring, bondAt, sides } = net;
        const f = i * 6;
        if (stuck[i] === 1) {
            for (let half = 0; half < 6; half += 3)
                for (let r = 0; r < 3; r++)
                    frames[f + half + r] =
                        roll[r * 3] * shapes.frames[f + half] +
                        roll[r * 3 + 1] * shapes.frames[f + half + 1] +
                        roll[r * 3 + 2] * shapes.frames[f + half + 2];
            return;
        }
        const a = i * 3;
        let nx = 0;
        let ny = 0;
        let nz = 0;
        const count = sides[i];
        for (let k = 0; k < count; k++) {
            const m = (k + 1) % count;
            if (!whole[bondAt[f + k]] || !whole[bondAt[f + m]]) continue;
            const j = ring[f + k] * 3;
            const l = ring[f + m] * 3;
            const x = at[j] - at[a];
            const y = at[j + 1] - at[a + 1];
            const z = at[j + 2] - at[a + 2];
            const u = at[l] - at[a];
            const v = at[l + 1] - at[a + 1];
            const w = at[l + 2] - at[a + 2];
            nx += y * w - z * v;
            ny += z * u - x * w;
            nz += x * v - y * u;
        }
        let size = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (size > 1e-6) {
            // Turns over a few frames, so that light doesn't flicker on it.
            const mix = 0.5 / size;
            nx = frames[f + 3] * 0.5 + nx * mix;
            ny = frames[f + 4] * 0.5 + ny * mix;
            nz = frames[f + 5] * 0.5 + nz * mix;
            size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
            frames[f + 3] = nx /= size;
            frames[f + 4] = ny /= size;
            frames[f + 5] = nz /= size;
        } else {
            nx = frames[f + 3];
            ny = frames[f + 4];
            nz = frames[f + 5];
        }
        let tx = frames[f] * 0.0001;
        let ty = frames[f + 1] * 0.0001;
        let tz = frames[f + 2] * 0.0001;
        for (let k = 0; k < count; k++) {
            if (!whole[bondAt[f + k]]) continue;
            const j = ring[f + k] * 3;
            const x = at[j] - at[a];
            const y = at[j + 1] - at[a + 1];
            const z = at[j + 2] - at[a + 2];
            const u = shapes.ways[i * 12 + k * 2];
            const v = shapes.ways[i * 12 + k * 2 + 1];
            tx += u * x - v * (ny * z - nz * y);
            ty += u * y - v * (nz * x - nx * z);
            tz += u * z - v * (nx * y - ny * x);
        }
        const out = tx * nx + ty * ny + tz * nz;
        tx -= out * nx;
        ty -= out * ny;
        tz -= out * nz;
        const length = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        frames[f] = tx / length;
        frames[f + 1] = ty / length;
        frames[f + 2] = tz / length;
    }

    const spot = [0, 0, 0];
    /** Where a cell by itself would have its corner. */
    function guess(i: number, k: number, stretch: number) {
        const f = i * 6;
        const c = i * 18 + k * 3;
        const u = shapes.corners[c] * stretch;
        const v = shapes.corners[c + 1] * stretch;
        const w = shapes.corners[c + 2];
        const [tx, ty, tz, nx, ny, nz] = [
            frames[f],
            frames[f + 1],
            frames[f + 2],
            frames[f + 3],
            frames[f + 4],
            frames[f + 5],
        ];
        spot[0] += peel.at[i * 3] + tx * u + (ny * tz - nz * ty) * v + nx * w;
        spot[1] += peel.at[i * 3 + 1] + ty * u + (nz * tx - nx * tz) * v + ny * w;
        spot[2] += peel.at[i * 3 + 2] + tz * u + (nx * ty - ny * tx) * v + nz * w;
    }

    /** Writes the lids of these cells, one after the other, and the walls of those that are torn. */
    function write(cells: readonly number[], lids: Sheet, walls: Sheet) {
        const { net, at, whole, strain } = peel;
        const { ring, bondAt, sides, rest } = net;
        for (const i of cells) turn(i);
        const put = (
            to: Sheet,
            n: number,
            x: number,
            y: number,
            z: number,
            nx: number,
            ny: number,
            nz: number,
            inner: number,
            i: number,
            j: number,
            l: number,
        ) => {
            const p = to.points + n;
            const places = to.position.array;
            places[p * 3] = x;
            places[p * 3 + 1] = y;
            places[p * 3 + 2] = z;
            const o = p * 4;
            const normals = to.normal.array;
            normals[o] = nx * 127;
            normals[o + 1] = ny * 127;
            normals[o + 2] = nz * 127;
            const rests = to.rest.array;
            for (let r = 0; r < 3; r++)
                rests[o + r] =
                    (rest[i * 3 + r] + rest[j * 3 + r] + rest[l * 3 + r]) * 10922;
            const marks = to.mark.array;
            marks[o] = inner * 255;
            marks[o + 1] = (strain[i] + strain[j] + strain[l]) * 85;
        };
        lids.points = walls.points = 0;
        for (const i of cells) {
            const f = i * 6;
            const a = i * 3;
            const count = sides[i];
            const ox = frames[f + 3];
            const oy = frames[f + 4];
            const oz = frames[f + 5];
            let open = false;
            put(lids, 0, at[a] + ox * OUTSIDE, at[a + 1] + oy * OUTSIDE, at[a + 2] + oz * OUTSIDE, ox, oy, oz, 0, i, i, i);
            put(lids, 7, at[a] - ox * INSIDE, at[a + 1] - oy * INSIDE, at[a + 2] - oz * INSIDE, -ox, -oy, -oz, 1, i, i, i);
            for (let c = 0; c < 6; c++) {
                const k = Math.min(c, count - 1);
                const m = (k + 1) % count;
                const j = ring[f + k];
                const l = ring[f + m];
                const one = whole[bondAt[f + k]] === 1;
                const two = whole[bondAt[f + m]] === 1;
                // The bond between the two neighbors closes the triangle.
                let three = false;
                const g = j * 6;
                for (let s = 0; s < sides[j]; s++)
                    if (ring[g + s] === l) three = whole[bondAt[g + s]] === 1;
                const withJ = one || (two && three);
                const withL = two || (one && three);
                let nx = ox;
                let ny = oy;
                let nz = oz;
                spot[0] = spot[1] = spot[2] = 0;
                let reach = 0;
                if (withJ && withL) {
                    for (let r = 0; r < 3; r++)
                        spot[r] = (at[a + r] + at[j * 3 + r] + at[l * 3 + r]) / 3;
                    nx += frames[g + 3] + frames[l * 6 + 3];
                    ny += frames[g + 4] + frames[l * 6 + 4];
                    nz += frames[g + 5] + frames[l * 6 + 5];
                } else {
                    const other = withJ ? j : withL ? l : -1;
                    reach = shapes.ragged[(other < 0 ? i : Math.min(i, other)) * 6 + (other < 0 ? k : 0)];
                    // Tips draw in and notches fill up, so the edge runs smoother than the cells.
                    const stretch = (other < 0 ? 0.55 : 0.92) + reach * 0.3;
                    guess(i, k, stretch);
                    if (other >= 0) {
                        // Its corner in the other cell's ring lies between the same three.
                        const h = other * 6;
                        for (let s = 0; s < sides[other]; s++) {
                            const n = (s + 1) % sides[other];
                            const x = ring[h + s];
                            const y = ring[h + n];
                            const third = other === j ? l : j;
                            if ((x === i && y === third) || (x === third && y === i)) {
                                guess(other, s, stretch);
                                break;
                            }
                        }
                        for (let r = 0; r < 3; r++) spot[r] /= 2;
                        nx += frames[h + 3];
                        ny += frames[h + 4];
                        nz += frames[h + 5];
                    }
                }
                const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
                nx /= size;
                ny /= size;
                nz /= size;
                const [x, y, z] = spot;
                // White pith sticks out from under a torn edge.
                const torn = withJ && withL ? 0 : 0.06 + reach * 0.34;
                // It is thinner there, too.
                const thin = withJ && withL ? 1 : 0.4;
                const ix = x + (x - at[a]) * torn - nx * INSIDE * thin;
                const iy = y + (y - at[a + 1]) * torn - ny * INSIDE * thin;
                const iz = z + (z - at[a + 2]) * torn - nz * INSIDE * thin;
                const ex = x + nx * OUTSIDE * thin;
                const ey = y + ny * OUTSIDE * thin;
                const ez = z + nz * OUTSIDE * thin;
                put(lids, 1 + c, ex, ey, ez, nx, ny, nz, 0, i, j, l);
                put(lids, 8 + c, ix, iy, iz, -nx, -ny, -nz, 1, i, j, l);
                // Written over by the next cell unless this one is torn.
                if (!withJ || !withL) open = true;
                // Lit mostly like the skin around it, or each cell would show as a step.
                const wx = x - at[a];
                const wy = y - at[a + 1];
                const wz = z - at[a + 2];
                const far = 0.35 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
                const vx = wx * far + nx * 0.65;
                const vy = wy * far + ny * 0.65;
                const vz = wz * far + nz * 0.65;
                put(walls, c, ex, ey, ez, vx, vy, vz, 0.4, i, j, l);
                put(walls, 6 + c, ix, iy, iz, vx, vy, vz, 1, i, j, l);
            }
            lids.points += LIDS.points;
            if (open) walls.points += WALLS.points;
        }
        // The next cell's walls may have been written past the end, where nothing is drawn.
        lids.shape.setDrawRange(0, (lids.points / LIDS.points) * LIDS.triangles * 3);
        walls.shape.setDrawRange(0, (walls.points / WALLS.points) * WALLS.triangles * 3);
    }

    const skinOf = (cells: number) => [
        sheet(cells * LIDS.points, lidIndex(cells)),
        // One more, as each cell's walls are written before it is known whether they show.
        sheet((cells + 1) * WALLS.points, wallIndex(cells)),
    ];
    const dress = (part: Sheet, group: Group) => {
        const mesh = new Mesh(part.shape, skinMaterial);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
    };

    /** Starts over with another ball. */
    function reset(next: Peel) {
        peel = next;
        const { net } = peel;
        shapes = measure(net);
        frames = Float32Array.from(shapes.frames);
        painted?.dispose();
        painted = paintSkin(
            renderer,
            plain ? 48 : 512,
            peel.spots,
            ORANGE.spots.radius,
        );
        skinPicture.value = painted.texture;
        const drop = (mesh: Mesh) => mesh.geometry.dispose();
        for (const mesh of parts.children) drop(mesh as Mesh);
        parts.clear();
        for (const mesh of rolling.children.slice(1)) {
            drop(mesh as Mesh);
            rolling.remove(mesh);
        }

        // Skin that nobody has touched is written once, and only its list of triangles changes.
        const all = Array.from({ length: net.cells }, (_, i) => i);
        const resting = {
            ...peel,
            at: net.rest,
            stuck: new Int8Array(net.cells).fill(1),
            whole: new Uint8Array(net.lengths.length).fill(1),
            strain: new Float32Array(net.cells),
            roll: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
        };
        const [full, none] = skinOf(net.cells);
        peel = resting;
        write(all, full, none);
        peel = next;
        const list = new Uint16Array(net.cells * 18);
        full.shape.setIndex(
            new BufferAttribute(list, 1).setUsage(DynamicDrawUsage),
        );
        still = { shape: full.shape, index: list };
        dress(full, rolling);

        moving = skinOf(net.cells);
        for (const part of moving) dress(part, parts);
        quiet = new Uint8Array(net.cells);
        sortCells();
    }

    /** Splits the cells into those that rest on the fruit and those that need drawing afresh. */
    function sortCells() {
        const { net, stuck, whole } = peel;
        let changed = false;
        active = [];
        for (let i = 0; i < net.cells; i++) {
            let calm = stuck[i] === 1 ? 1 : 0;
            for (let k = 0; calm && k < net.sides[i]; k++)
                if (stuck[net.ring[i * 6 + k]] !== 1 || !whole[net.bondAt[i * 6 + k]])
                    calm = 0;
            if (quiet[i] !== calm) changed = true;
            quiet[i] = calm;
            if (!calm && stuck[i] >= 0) active.push(i);
        }
        if (!changed) return;
        let n = 0;
        for (let i = 0; i < net.cells; i++) {
            if (!quiet[i]) continue;
            const p = i * LIDS.points;
            for (let k = 0; k < net.sides[i]; k++) {
                still.index[n++] = p;
                still.index[n++] = p + 1 + k;
                still.index[n++] = p + 1 + ((k + 1) % net.sides[i]);
            }
        }
        still.shape.setDrawRange(0, n);
        const list = still.shape.getIndex() as BufferAttribute;
        list.clearUpdateRanges();
        list.addUpdateRange(0, Math.max(1, n));
        list.needsUpdate = true;
    }

    const grid = new Matrix4();
    const spin = new Quaternion();
    let width = 0;
    let height = 0;
    let sharp = Math.min(2, devicePixelRatio);
    function fit() {
        if (!width || !height) return;
        renderer.setPixelRatio(sharp);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        // The narrow side decides.
        const half = Math.atan(ROOM / 6.2);
        camera.fov =
            ((2 * Math.atan(Math.tan(half) / Math.min(1, camera.aspect))) /
                Math.PI) *
            180;
        camera.position.set(0, -1.25, 6.1);
        camera.lookAt(0, 0, -0.1);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    }
    new ResizeObserver(([entry]) => {
        width = entry.contentRect.width;
        height = entry.contentRect.height;
        fit();
        // A new size empties the canvas, and a paused game draws nothing by itself.
        renderer.render(scene, camera);
    }).observe(canvas);
    const levels: [[number, boolean], ...[number, boolean][]] = plain
        ? [[SOFT, false]]
        : best
          ? [[sharp, true]]
          : [
              [sharp, true],
              [Math.min(1.5, sharp), true],
              [1.15, false],
              [0.85, false],
          ];
    const pace = createPace(levels, ([ratio, shadows]) => {
        sharp = ratio;
        sun.castShadow = shadows;
        fit();
    });
    if (plain) sharp = SOFT;

    const ray = new Raycaster();
    const where = new Vector2();
    const look = new Vector3();
    /** Points a ray from the eye through a place on the screen, from -1 to 1 each way. */
    function aim(x: number, y: number) {
        ray.setFromCamera(where.set(x, y), camera);
        return ray.ray;
    }

    return {
        /** Draws without a graphics processor, so everything has to be simpler. */
        plain,
        reset,
        /** Where a place on the screen is, at this height over the table. */
        reach(x: number, y: number, z: number): Vector {
            const { origin, direction } = aim(x, y);
            const far = (z - origin.z) / direction.z;
            return [origin.x + direction.x * far, origin.y + direction.y * far, z];
        },
        /** The loose skin or edge that a finger is on, or -1. Skin behind the ball doesn't count. */
        pick(x: number, y: number, within: number): number {
            let best = -1;
            let least = within;
            const { net, at } = peel;
            for (let i = 0; i < net.cells; i++) {
                if (!peel.canGrab(i)) continue;
                look.fromArray(at, i * 3);
                const flat = Math.hypot(look.x, look.y);
                if (look.z < 0 && flat < 0.95) continue;
                if (peel.stuck[i] === 1 && look.z < 0.05) continue;
                look.project(camera);
                const near =
                    Math.hypot((look.x - x) * width, (look.y - y) * height) / 2 +
                    // Of two that are as near, the loose one.
                    (peel.stuck[i] === 1 ? 6 : 0);
                if (near < least) {
                    least = near;
                    best = i;
                }
            }
            return best;
        },
        /** Where a cell is on the screen, from -1 to 1 each way. */
        seen(i: number): readonly [number, number] {
            look.fromArray(peel.at, i * 3).project(camera);
            return [look.x, look.y];
        },
        draw(seconds: number) {
            pace(seconds);
            for (const cells of peel.takeLanded()) {
                const [lids, walls] = skinOf(cells.length);
                write(cells, lids, walls);
                dress(lids, parts);
                dress(walls, parts);
            }
            sortCells();
            write(active, moving[0], moving[1]);
            for (const { position, normal, rest, mark, points } of moving)
                for (const part of [position, normal, rest, mark]) {
                    part.clearUpdateRanges();
                    part.addUpdateRange(0, points * part.itemSize);
                    part.needsUpdate = true;
                }
            const r = peel.roll;
            grid.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1);
            rolling.quaternion.copy(spin.setFromRotationMatrix(grid));
            renderer.render(scene, camera);
        },
    };
}
