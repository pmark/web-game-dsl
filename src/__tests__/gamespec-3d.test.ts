import { describe, expect, it } from '@jest/globals';
import { Matrix4, Vector3 } from 'three';
import { createChase } from '../gamespec/chase';
import { type Part, moldParts } from '../gamespec/models';
import { radarBox } from '../gamespec/radar';

const settle = (
    chase: ReturnType<typeof createChase>,
    at: { x: number; y: number },
    other?: { x: number; y: number },
) => {
    let view = chase.move(0, at, other);
    for (let i = 0; i < 300; i++) view = chase.move(1 / 60, at, other);
    return view;
};

describe('chase camera', () => {
    const camera = { follows: 'boat', distance: 20, pitch: 45 };

    it('stays behind what it follows, whichever way the world goes', () => {
        const at = { x: 30, y: 10 };
        const up = settle(createChase(camera), at);
        expect(up.eye.x).toBeCloseTo(30);
        expect(up.eye.y).toBeGreaterThan(20);
        const right = settle(
            createChase(camera, () => 0),
            at,
        );
        expect(right.eye.x).toBeLessThan(20);
        expect(right.eye.y).toBeCloseTo(10);
        expect(right.eye.z).toBeCloseTo(20 * Math.SQRT1_2);
    });

    it('turns a stick with the world, so that up goes up the screen', () => {
        for (const way of [-Math.PI / 2, 0, 2, -3]) {
            const chase = createChase(camera, () => way);
            settle(chase, { x: 0, y: 0 });
            const up = chase.steer({ x: 0, y: -1 });
            expect(up.x).toBeCloseTo(Math.cos(way));
            expect(up.y).toBeCloseTo(Math.sin(way));
            // Right on the screen is a quarter turn on, clockwise as y goes down.
            const right = chase.steer({ x: 1, y: 0 });
            expect(right.x).toBeCloseTo(Math.cos(way + Math.PI / 2));
            expect(right.y).toBeCloseTo(Math.sin(way + Math.PI / 2));
        }
        // A camera that never turns leaves the stick alone.
        const still = createChase(camera).steer({ x: 0.3, y: 0.7 });
        expect(still.x).toBeCloseTo(0.3);
        expect(still.y).toBeCloseTo(0.7);
    });

    it('turns the short way round', () => {
        let way = 3;
        const chase = createChase(camera, () => way);
        settle(chase, { x: 0, y: 0 });
        way = -3;
        const next = chase.move(0.1, { x: 0, y: 0 });
        expect(next.way).toBeGreaterThan(3);
    });

    it('rises when land behind would hide what it follows', () => {
        const wall = ({ y }: { y: number }) => (y > 3 ? 6 : 0);
        const flat = settle(createChase(camera), { x: 0, y: 0 });
        const high = settle(
            createChase(camera, () => -Math.PI / 2, wall),
            { x: 0, y: 0 },
        );
        expect(high.eye.z).toBeGreaterThan(flat.eye.z + 2);
        const part = 3.5 / high.eye.y;
        expect(high.eye.z * part).toBeGreaterThan(6);
    });

    it('backs off to keep a second one in the picture, up to a point', () => {
        const at = { x: 0, y: 0 };
        const alone = settle(createChase(camera), at);
        const near = settle(createChase(camera), at, { x: 0, y: 10 });
        const far = settle(createChase(camera), at, { x: 0, y: 500 });
        expect(near.eye.z).toBeGreaterThan(alone.eye.z);
        expect(far.eye.z).toBeLessThan(alone.eye.z * 1.5);
        expect(far.to.y).toBeLessThan(6);
    });

    it('stays where it was when there is nothing left to follow', () => {
        const chase = createChase(camera);
        const before = settle(chase, { x: 5, y: 6 });
        expect(chase.move(1).eye).toEqual(before.eye);
    });
});

describe('models', () => {
    const box: Part = { shape: 'box', color: '#f00', size: 1 };

    it('draws all that looks and moves alike as one', () => {
        expect(moldParts([box, { ...box, at: [2, 0, 0] }])).toHaveLength(1);
        const mixed = moldParts([
            box,
            { ...box, glows: true },
            { ...box, clear: 0.5 },
            { ...box, clear: 0.2 },
            { ...box, spins: 1 },
        ]);
        expect(mixed).toHaveLength(5);
        expect(mixed.map(({ glows }) => glows)).toEqual([
            false,
            true,
            true,
            true,
            false,
        ]);
        expect(mixed.filter(({ motion }) => motion)).toHaveLength(1);
    });

    it('flings a part off once, and leaves it lying where it lands', () => {
        const flung = { by: [2, 1, 6], floor: 0.5, turns: [0, 0, 90] } as const;
        const [{ motion, settles }] = moldParts([
            { ...box, at: [0, 0, 3], flung },
        ]);
        const at = (age?: number) => {
            const matrix = new Matrix4();
            motion?.(matrix, 0, 0, age);
            return new Vector3(0, 0, 3).applyMatrix4(matrix);
        };
        expect(at(0).toArray()).toEqual([0, 0, 3]);
        expect(at(0.15).z).toBeGreaterThan(3);
        let was = at(0);
        for (let age = 0.02; age < 4; age += 0.02) {
            const now = at(age);
            expect(now.z).toBeGreaterThan(0.499);
            expect(now.distanceTo(was)).toBeLessThan(0.4);
            was = now;
        }
        expect(at(4).z).toBeCloseTo(0.5);
        expect(at(4).x).toBeGreaterThan(1);
        expect(at(4).distanceTo(at(9))).toBeCloseTo(0);
        expect(at(settles).distanceTo(at(9))).toBeCloseTo(0);
        expect(at(settles - 0.1).distanceTo(at(9))).toBeGreaterThan(0.05);
        // Without an age, as in scenery, it lies there already.
        expect(at().distanceTo(at(9))).toBeCloseTo(0);
    });

    it('puts each part where it says, as large as it says', () => {
        const [{ geometry }] = moldParts([
            { ...box, at: [1, 2, 3], size: [2, 4, 6] },
        ]);
        geometry.computeBoundingBox();
        expect(geometry.boundingBox?.min.toArray()).toEqual([0, 0, 0]);
        expect(geometry.boundingBox?.max.toArray()).toEqual([2, 4, 6]);
    });

    it('makes every shape one unit large, with its front ahead', () => {
        const shapes = [
            'box',
            'ball',
            'cone',
            'pillar',
            'rock',
            'crystal',
            'hull',
            'disc',
            'ring',
            'star',
        ] as const;
        for (const shape of shapes) {
            const [{ geometry }] = moldParts([
                { shape, color: '#fff', size: 1 },
            ]);
            const places = [...geometry.getAttribute('position').array];
            expect(places.every(Number.isFinite)).toBe(true);
            expect(Math.max(...places)).toBeLessThanOrEqual(0.501);
            expect(Math.min(...places)).toBeGreaterThanOrEqual(-0.501);
        }
    });
});

describe('legs', () => {
    const hinge = [0.5, 0.2, 1] as const;
    const [{ motion }] = moldParts([
        {
            shape: 'pillar',
            color: '#fff',
            at: [0.5, 0.2, 0.5],
            size: [0.2, 0.2, 1],
            hinge,
            strides: { far: 30, every: 2 },
        },
    ]);
    /** Where the foot is after this far, at this pace. */
    const foot = (gone: number, pace: number, seconds = 0) => {
        const matrix = new Matrix4();
        motion?.(matrix, seconds, 0, 0, gone, pace);
        return new Vector3(0.5, 0.2, 0).applyMatrix4(matrix);
    };

    it('swing forward and back as far as the model goes', () => {
        const [one, other] = [foot(0.5, 1), foot(1.5, 1)];
        expect(Math.abs(one.x - 0.5)).toBeCloseTo(0.5);
        expect(other.x - 0.5).toBeCloseTo(0.5 - one.x);
        // Not to the side, which is what a tail does.
        for (const { y } of [one, other]) expect(y).toBeCloseTo(0.2);
        expect(foot(2, 1).x).toBeCloseTo(0.5);
    });

    it('stand straight while the model stands, however long', () => {
        for (const seconds of [0, 0.4, 7])
            expect(foot(0.5, 0, seconds).x).toBeCloseTo(0.5);
    });
});

describe('map size', () => {
    it('goes from side to side, or in the right corner', () => {
        const whole = radarBox(400, { height: 9 }, 10);
        expect([whole.left, whole.width]).toEqual([6, 388]);
        const small = radarBox(400, { height: 6, width: 14 }, 10);
        expect(small.width).toBe(140);
        expect(small.left + small.width).toBe(394);
    });
});
