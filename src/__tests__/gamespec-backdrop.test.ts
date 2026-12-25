import {
    BufferGeometry,
    InstancedMesh,
    PerspectiveCamera,
    PointLight,
    Points,
    PointsMaterial,
    Texture,
    Vector3,
} from 'three';
import { type Look, aimCamera, createWorld } from '../gamespec/backdrop';
import { createCamera, createMatcher, findBoss } from '../gamespec/camera';
import { createPace } from '../gamespec/pace';
import type { GameSnapshot } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';

const spec: GameSpec = {
    version: 1,
    arena: { width: 20, height: 40 },
    counters: {},
    statuses: [{ id: 'burning', tags: ['hot'] }],
    kinds: [
        {
            id: 'hero',
            radius: 1,
            health: 10,
            tags: ['friend'],
            movement: [{ type: 'pointer', speed: 1 }],
        },
        { id: 'moth', radius: 1, health: 2, tags: ['enemy'] },
        { id: 'king', radius: 2, health: 90, tags: ['enemy'] },
        { id: 'lamp', radius: 1, tags: ['hot'] },
    ],
    spawns: [],
    contacts: [],
    outcomes: [],
};

type Entity = GameSnapshot['entities'][number];
const entity = (id: number, kind: string, x: number, y: number, more = {}) =>
    ({ id, kind, radius: 1, at: { x, y }, ...more }) as Entity;
const snapshot = (
    entities: Entity[],
    status: GameSnapshot['status'] = 'running',
) => ({ entities, status, tick: 0 }) as unknown as GameSnapshot;

/** Runs the camera for a while at 60 frames a second and returns the end. */
function settle(
    camera: ReturnType<typeof createCamera>,
    entities: Entity[],
    seconds = 6,
) {
    let view = camera.move({ entities, tick: 0, seconds: 0 });
    for (let i = 0; i < seconds * 60; i++)
        view = camera.move({ entities, tick: 0, seconds: 1 / 60 });
    return view;
}

function loaded(options?: Parameters<typeof createCamera>[0]) {
    const camera = createCamera(options);
    camera.load(spec);
    return camera;
}

describe('the automatic camera', () => {
    it('starts high above the middle, then follows the player part of the way', () => {
        const camera = loaded();
        const start = camera.move({ entities: [], tick: 0, seconds: 0 });
        expect(start).toEqual({ x: 10, y: 20, height: 64, moving: true });
        const end = settle(camera, [entity(1, 'hero', 18, 4)]);
        expect(end.x).toBeCloseTo(14, 1);
        expect(end.y).toBeCloseTo(12, 1);
        expect(end.height).toBeCloseTo(40, 1);
        expect(end.moving).toBe(false);
    });

    it('follows whoever a status lets the person steer', () => {
        const camera = createCamera();
        camera.load({
            ...spec,
            statuses: [
                {
                    id: 'possessed',
                    movement: [{ type: 'pointer', speed: 1 }],
                },
            ],
        });
        const moth = entity(1, 'moth', 18, 20, { statuses: ['possessed'] });
        expect(settle(camera, [moth]).x).toBeCloseTo(14, 1);
    });

    it('moves the same distance at any frame rate', () => {
        const at = (rate: number) => {
            const camera = loaded();
            let view = camera.move({ entities: [], tick: 0, seconds: 0 });
            for (let i = 0; i < rate; i++)
                view = camera.move({
                    entities: [entity(1, 'hero', 18, 4)],
                    tick: 0,
                    seconds: 1 / rate,
                });
            return view.x;
        };
        expect(at(120)).toBeCloseTo(at(30), 6);
    });

    it('leans towards a boss and drops lower, until it is gone', () => {
        const camera = loaded();
        const hero = entity(1, 'hero', 10, 20);
        const met = settle(camera, [hero, entity(2, 'king', 10, 0)]);
        expect(met.y).toBeCloseTo(12, 1);
        expect(met.height).toBeCloseTo(28, 1);
        expect(settle(camera, [hero]).height).toBeCloseTo(40, 1);
    });

    it('takes another boss, or none', () => {
        const scene = [entity(1, 'hero', 10, 20), entity(2, 'moth', 10, 0)];
        expect(settle(loaded({ boss: 'enemy' }), scene).height).toBeCloseTo(28);
        const king = [scene[0], entity(2, 'king', 10, 0)];
        expect(settle(loaded({ boss: false }), king).height).toBeCloseTo(40, 1);
    });

    it('shakes when the player is hurt, not when an enemy is', () => {
        const camera = loaded();
        settle(camera, []);
        const hurt = (kind: string) => {
            camera.ticked(
                snapshot([entity(1, kind, 10, 20, { health: 5 })]),
                snapshot([entity(1, kind, 10, 20, { health: 4 })]),
            );
            return camera.move({ entities: [], tick: 0, seconds: 1 / 60 });
        };
        expect(hurt('moth').moving).toBe(false);
        expect(hurt('hero').moving).toBe(true);
        expect(settle(camera, [], 1).moving).toBe(false);
    });

    it('rises on a win, sinks on a loss, and starts again on a new run', () => {
        const camera = loaded();
        camera.ticked(snapshot([]), snapshot([], 'won'));
        expect(settle(camera, []).height).toBeCloseTo(56, 0);
        camera.ticked(snapshot([]), snapshot([], 'lost'));
        expect(settle(camera, []).height).toBeCloseTo(22, 0);
        camera.load(spec);
        expect(settle(camera, []).height).toBeCloseTo(40, 0);
    });

    it('holds still for people who ask for reduced motion', () => {
        const camera = loaded({ still: true });
        camera.ticked(
            snapshot([entity(1, 'hero', 0, 0, { health: 5 })]),
            snapshot([entity(1, 'hero', 0, 0, { health: 4 })]),
        );
        const view = settle(camera, [entity(1, 'hero', 0, 0)]);
        expect(view).toEqual({ x: 10, y: 20, height: 40, moving: false });
    });

    it('finds a boss only when one kind stands out', () => {
        expect(findBoss(spec)).toBe('king');
        const kinds = spec.kinds.filter(({ id }) => id !== 'king');
        expect(findBoss({ ...spec, kinds })).toBeUndefined();
    });

    it('matches kinds, tags, and tags that a status grants', () => {
        const matches = createMatcher(spec);
        const moth = entity(1, 'moth', 0, 0);
        expect(matches(moth, 'moth')).toBe(true);
        expect(matches(moth, 'enemy')).toBe(true);
        expect(matches(moth, 'hot')).toBe(false);
        expect(matches({ ...moth, statuses: ['burning'] }, 'hot')).toBe(true);
    });
});

describe('aimCamera', () => {
    const placement = {
        width: 390,
        height: 844,
        left: 14,
        top: 66,
        arenaWidth: 360,
    };
    /** Where a point in the scene lands on the page, in CSS pixels. */
    function pixel(
        view: { x: number; y: number; height: number },
        at: Vector3,
    ) {
        const camera = new PerspectiveCamera();
        aimCamera(camera, spec.arena, { ...view, moving: false }, placement);
        const { x, y } = at.project(camera);
        return {
            x: ((x + 1) / 2) * placement.width,
            y: ((1 - y) / 2) * placement.height,
        };
    }
    const views = [
        { x: 10, y: 20, height: 40 },
        { x: 1, y: 33, height: 22 },
        { x: 19, y: 2, height: 64 },
    ];

    it('keeps the arena behind the game wherever the camera is', () => {
        for (const view of views) {
            const corner = pixel(view, new Vector3(-10, 20, 0));
            expect(corner.x).toBeCloseTo(14, 3);
            expect(corner.y).toBeCloseTo(66, 3);
            const opposite = pixel(view, new Vector3(10, -20, 0));
            expect(opposite.x).toBeCloseTo(374, 3);
            expect(opposite.y).toBeCloseTo(66 + 720, 3);
        }
    });

    it('shifts what is below the arena, which is what gives it depth', () => {
        const [a, b] = views.map((view) => pixel(view, new Vector3(0, 0, -10)));
        expect(Math.abs(a.x - b.x)).toBeGreaterThan(10);
    });
});

describe('createWorld', () => {
    const look: Look = {
        haze: '#112233',
        light: '#ffffff',
        ground: { color: '#888888', grates: 0.3 },
        bottom: { color: '#ff0000', depth: 12 },
        glows: [{ from: 'hot', color: '#ff8800', reach: 8 }],
        scenery: [
            {
                shape: 'rock',
                count: 50,
                color: '#444444',
                size: [1, 3],
                depth: [2, 6],
                where: 'around',
            },
            {
                shape: 'crystal',
                count: 10,
                color: '#ffff00',
                size: [0.1, 0.2],
                depth: [1, 9],
                where: 'anywhere',
                glows: true,
                rise: 2,
            },
        ],
    };
    const view = { x: 0, y: 0, height: 40, moving: false };
    const frame = (entities: Entity[], seconds = 0.1) => ({
        entities,
        tick: 0,
        unit: 1,
        seconds,
    });
    const meshes = (world: ReturnType<typeof createWorld>) =>
        world.scene.children.filter(
            (thing): thing is InstancedMesh => thing instanceof InstancedMesh,
        );
    const positions = (mesh: InstancedMesh) =>
        Array.from({ length: mesh.count }, (_, i) =>
            new Vector3().fromArray(mesh.instanceMatrix.array, i * 16 + 12),
        );

    it('draws each kind of scenery at once, and the same way every time', () => {
        const [first, second] = [0, 1].map(() =>
            meshes(createWorld(spec, { look })),
        );
        expect(first).toHaveLength(3);
        expect(first.map((mesh) => [...mesh.instanceMatrix.array])).toEqual(
            second.map((mesh) => [...mesh.instanceMatrix.array]),
        );
    });

    it('keeps scenery that goes around out of the arena', () => {
        const [, rocks] = meshes(createWorld(spec, { look }));
        for (const { x, y } of positions(rocks))
            expect(Math.abs(x) > 10 || Math.abs(y) > 20).toBe(true);
    });

    it('raises scenery and starts it again from the bottom', () => {
        const world = createWorld(spec, { look });
        const sparks = meshes(world)[2];
        const before = positions(sparks);
        for (let i = 0; i < 100; i++) {
            world.frame(frame([]), view);
            for (const { z } of positions(sparks)) {
                expect(z).toBeLessThanOrEqual(-1);
                expect(z).toBeGreaterThanOrEqual(-9.101);
            }
        }
        expect(positions(sparks)).not.toEqual(before);
    });

    it('raises tall scenery without lifting it over the arena', () => {
        const world = createWorld(spec, {
            look: {
                ...look,
                scenery: [
                    {
                        shape: 'pillar',
                        count: 9,
                        color: '#fff',
                        size: [1, 1],
                        tall: 10,
                        depth: [2, 10],
                        where: 'anywhere',
                        rise: 1,
                    },
                ],
            },
        });
        for (let i = 0; i < 100; i++) {
            world.frame(frame([]), view);
            for (const { z } of positions(meshes(world)[1]))
                expect(z + 5).toBeLessThanOrEqual(-1.999);
        }
    });

    it('finds room around the arena for scenery of any size', () => {
        const huge: Look = {
            ...look,
            scenery: [
                {
                    shape: 'rock',
                    count: 5,
                    color: '#fff',
                    size: [90, 90],
                    depth: [0, 0],
                    where: 'around',
                },
            ],
        };
        expect(meshes(createWorld(spec, { look: huge }))[1].count).toBe(5);
    });

    it('holds scenery still for reduced motion', () => {
        const animate = jest.fn();
        const world = createWorld(spec, {
            look,
            camera: { still: true },
            build: () => animate,
        });
        const sparks = meshes(world)[2];
        world.frame(frame([]), view);
        const before = positions(sparks);
        world.frame(frame([]), view);
        expect(positions(sparks)).toEqual(before);
        expect(animate).toHaveBeenLastCalledWith(
            expect.objectContaining({ seconds: 0 }),
            view,
        );
    });

    it('frees what `build` added, including points and textures', () => {
        const points = new Points(
            new BufferGeometry(),
            new PointsMaterial({ map: new Texture() }),
        );
        const sky = new Texture();
        const freed: string[] = [];
        sky.addEventListener('dispose', () => freed.push('sky'));
        points.geometry.addEventListener('dispose', () => freed.push('shape'));
        points.material.addEventListener('dispose', () => freed.push('paint'));
        points.material.map?.addEventListener('dispose', () =>
            freed.push('picture'),
        );
        createWorld(spec, {
            look,
            build(scene) {
                scene.add(points);
                scene.background = sky;
            },
        }).dispose();
        expect(freed.sort()).toEqual(['paint', 'picture', 'shape', 'sky']);
    });

    it('lights up around glowing entities, and fades when they are gone', () => {
        const world = createWorld(spec, { look });
        const lit = () =>
            world.scene.children.filter(
                (thing) => thing instanceof PointLight && thing.intensity > 1,
            );
        const run = (entities: Entity[]) => {
            for (let i = 0; i < 20; i++) world.frame(frame(entities), view);
        };
        run([
            entity(1, 'lamp', 0, 0),
            entity(2, 'moth', 5, 5),
            entity(3, 'moth', 20, 40, { statuses: ['burning'] }),
        ]);
        expect(lit().map(({ position: { x, y } }) => [x, y])).toEqual([
            [-10, 20],
            [10, -20],
        ]);
        run(Array.from({ length: 9 }, (_, i) => entity(i, 'lamp', i, i)));
        expect(lit()).toHaveLength(4);
        run([]);
        expect(lit()).toHaveLength(0);
    });

    it('adds objects of your own and animates them', () => {
        const animate = jest.fn();
        const mine = new PointLight();
        const world = createWorld(spec, {
            look: { haze: '#000', light: '#fff' },
            build(scene, arena) {
                expect(arena).toEqual({ width: 20, height: 40 });
                scene.add(mine);
                return animate;
            },
        });
        const now = frame([]);
        world.frame(now, view);
        expect(world.scene.children).toContain(mine);
        expect(animate).toHaveBeenCalledWith(now, view);
    });
});

describe('createPace', () => {
    /** Plays for ten seconds where each level draws frames of a set length. */
    function run(seconds: (level: number) => number) {
        const used: number[] = [];
        let level = 3;
        const frame = createPace([3, 2, 1, 0], (next) => {
            level = next;
            used.push(next);
        });
        for (let time = 0; time < 10; time += seconds(level))
            frame(seconds(level));
        return used;
    }

    it('leaves a smooth game alone', () => {
        expect(run(() => 1 / 60)).toEqual([]);
    });

    it('stops at the best level that is smooth', () => {
        expect(run((level) => (level > 1 ? 1 / 40 : 1 / 60))).toEqual([2, 1]);
    });

    it('hides a decoration that is too slow at any level', () => {
        expect(run((level) => (level > 0 ? 1 / 40 : 1 / 60))).toEqual([
            2, 1, 0,
        ]);
    });

    it('brings it back if hiding it did not help', () => {
        expect(run(() => 1 / 30)).toEqual([2, 1, 0, 3]);
    });

    it('hides one that is slower than any gap from loading', () => {
        expect(run((level) => (level > 0 ? 1 / 8 : 1 / 60))).toEqual([2, 1, 0]);
    });

    it('leaves a 50 Hz display alone', () => {
        expect(run(() => 1 / 49.5)).toEqual([]);
    });

    it('judges again if frames become slower still', () => {
        const used: number[] = [];
        const frame = createPace([1, 0], (next) => used.push(next));
        for (let i = 0; i < 300; i++) frame(1 / 30);
        expect(used).toEqual([0, 1]);
        for (let i = 0; i < 20; i++) frame(1 / 20);
        expect(used).toEqual([0, 1, 0]);
    });

    it('ignores the gaps that loading leaves', () => {
        const apply = jest.fn();
        const frame = createPace([1, 0], apply);
        for (let i = 0; i < 100; i++) frame(i % 2 ? 0.2 : 1 / 60);
        expect(apply).not.toHaveBeenCalled();
    });
});
